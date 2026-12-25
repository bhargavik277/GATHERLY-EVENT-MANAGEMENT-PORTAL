"""Admin platform metrics, user management, and registration overview services."""

import math
import uuid
from datetime import UTC, datetime

from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.models.enums import EventStatus, RegistrationStatus, UserRole
from app.models.event import Event
from app.models.event_registration import EventRegistration
from app.models.user import User
from app.schemas.admin import (
    AdminDashboardResponse,
    AdminUserUpdateRequest,
    PaginatedUsersResponse,
)
from app.schemas.auth import UserResponse
from app.schemas.registration import (
    AttendeeSummary,
    EventBriefSummary,
    PaginatedRegistrationsResponse,
    RegistrationDetailResponse,
)
from app.services.exceptions import ConflictError, NotFoundError


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def get_admin_dashboard_metrics(db: Session) -> AdminDashboardResponse:
    """Compute platform-wide counts using single-pass SQL aggregations."""
    user_row = db.execute(
        select(
            func.count(User.id).label("total"),
            func.coalesce(
                func.sum(case((User.is_active.is_(True), 1), else_=0)), 0
            ).label("active"),
        )
    ).one()
    total_users = int(user_row.total or 0)
    active_users = int(user_row.active or 0)
    inactive_users = max(total_users - active_users, 0)

    now = datetime.now(UTC)
    event_row = db.execute(
        select(
            func.count(Event.id).label("total"),
            func.coalesce(
                func.sum(case((Event.status == EventStatus.DRAFT, 1), else_=0)), 0
            ).label("draft"),
            func.coalesce(
                func.sum(case((Event.status == EventStatus.PUBLISHED, 1), else_=0)), 0
            ).label("published"),
            func.coalesce(
                func.sum(case((Event.status == EventStatus.CANCELLED, 1), else_=0)), 0
            ).label("cancelled"),
            func.coalesce(
                func.sum(case((Event.status == EventStatus.COMPLETED, 1), else_=0)), 0
            ).label("completed"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            (Event.status == EventStatus.PUBLISHED)
                            & (Event.start_datetime > now),
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("upcoming"),
        )
    ).one()

    total_confirmed_registrations = int(
        db.execute(
            select(func.count(EventRegistration.id)).where(
                EventRegistration.status == RegistrationStatus.CONFIRMED
            )
        ).scalar_one()
        or 0
    )

    return AdminDashboardResponse(
        total_users=total_users,
        active_users=active_users,
        inactive_users=inactive_users,
        total_events=int(event_row.total or 0),
        draft_events=int(event_row.draft or 0),
        published_events=int(event_row.published or 0),
        cancelled_events=int(event_row.cancelled or 0),
        completed_events=int(event_row.completed or 0),
        total_confirmed_registrations=total_confirmed_registrations,
        upcoming_published_events=int(event_row.upcoming or 0),
    )


def list_users(
    db: Session,
    *,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None,
    role: UserRole | None = None,
    is_active: bool | None = None,
) -> PaginatedUsersResponse:
    """Return a paginated, filtered list of safe user profiles."""
    filters = []
    if role is not None:
        filters.append(User.role == role)
    if is_active is not None:
        filters.append(User.is_active.is_(is_active))
    if search and search.strip():
        pattern = f"%{_escape_like(search.strip().lower())}%"
        filters.append(
            or_(
                func.lower(User.full_name).like(pattern, escape="\\"),
                func.lower(User.email).like(pattern, escape="\\"),
            )
        )

    total = db.execute(select(func.count(User.id)).where(*filters)).scalar_one()
    offset = (page - 1) * page_size
    users = (
        db.execute(
            select(User)
            .where(*filters)
            .order_by(User.created_at.desc(), User.id.asc())
            .offset(offset)
            .limit(page_size)
        )
        .scalars()
        .all()
    )
    total_pages = math.ceil(total / page_size) if total > 0 else 0
    return PaginatedUsersResponse(
        items=[UserResponse.model_validate(u) for u in users],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def update_user_account(
    db: Session,
    target_user_id: uuid.UUID,
    current_admin: User,
    payload: AdminUserUpdateRequest,
) -> User:
    """Update a user's active status or role with self/last-admin safety guards."""
    user = db.execute(select(User).where(User.id == target_user_id)).scalar_one_or_none()
    if user is None:
        raise NotFoundError("User not found.")

    update_data = payload.model_dump(exclude_unset=True)
    new_is_active = update_data.get("is_active", user.is_active)
    new_role = update_data.get("role", user.role)

    if user.id == current_admin.id and new_is_active is False:
        raise ConflictError("Administrators cannot deactivate their own account.")

    if user.id == current_admin.id and new_role != UserRole.ADMIN:
        raise ConflictError("Administrators cannot remove their own ADMIN role.")

    # Protect against disabling or demoting the last active administrator.
    removing_active_admin = (
        user.role == UserRole.ADMIN
        and user.is_active is True
        and (new_role != UserRole.ADMIN or new_is_active is False)
    )
    if removing_active_admin:
        active_admin_count = db.execute(
            select(func.count(User.id)).where(
                User.role == UserRole.ADMIN,
                User.is_active.is_(True),
            )
        ).scalar_one()
        if active_admin_count <= 1:
            raise ConflictError("Cannot deactivate or demote the last active administrator.")

    if "is_active" in update_data and update_data["is_active"] is not None:
        user.is_active = update_data["is_active"]
    if "role" in update_data and update_data["role"] is not None:
        user.role = update_data["role"]

    db.commit()
    db.refresh(user)
    return user


def list_all_registrations(
    db: Session,
    *,
    page: int = 1,
    page_size: int = 20,
    status_filter: RegistrationStatus | None = None,
    event_id: uuid.UUID | None = None,
) -> PaginatedRegistrationsResponse:
    """Return paginated platform-wide registrations with safe summaries."""
    filters = []
    if status_filter is not None:
        filters.append(EventRegistration.status == status_filter)
    if event_id is not None:
        filters.append(EventRegistration.event_id == event_id)

    total = db.execute(
        select(func.count(EventRegistration.id)).where(*filters)
    ).scalar_one()
    offset = (page - 1) * page_size
    rows = (
        db.execute(
            select(EventRegistration)
            .options(
                joinedload(EventRegistration.attendee),
                joinedload(EventRegistration.event),
            )
            .where(*filters)
            .order_by(EventRegistration.registered_at.desc(), EventRegistration.id.asc())
            .offset(offset)
            .limit(page_size)
        )
        .scalars()
        .all()
    )
    total_pages = math.ceil(total / page_size) if total > 0 else 0
    items = [
        RegistrationDetailResponse(
            id=row.id,
            event_id=row.event_id,
            attendee_id=row.attendee_id,
            status=row.status,
            registered_at=row.registered_at,
            cancelled_at=row.cancelled_at,
            attendee=AttendeeSummary.model_validate(row.attendee),
            event=EventBriefSummary.model_validate(row.event),
        )
        for row in rows
    ]
    return PaginatedRegistrationsResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )
