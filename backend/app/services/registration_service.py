"""Business logic for attendee registrations, cancellation, and capacity enforcement."""

import math
import uuid
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.models.enums import EventStatus, RegistrationStatus, UserRole
from app.models.event import Event
from app.models.event_registration import EventRegistration
from app.models.mixins import ensure_utc
from app.models.user import User
from app.schemas.registration import (
    AttendeeSummary,
    EventAvailabilityResponse,
    EventBriefSummary,
    PaginatedRegistrationsResponse,
    RegistrationDetailResponse,
)
from app.services.event_service import ensure_can_manage_event
from app.services.exceptions import (
    ConflictError,
    ForbiddenError,
    NotFoundError,
)


def _count_confirmed(db: Session, event_id: uuid.UUID) -> int:
    return db.execute(
        select(func.count(EventRegistration.id)).where(
            EventRegistration.event_id == event_id,
            EventRegistration.status == RegistrationStatus.CONFIRMED,
        )
    ).scalar_one()


def _serialize_detail(registration: EventRegistration) -> RegistrationDetailResponse:
    return RegistrationDetailResponse(
        id=registration.id,
        event_id=registration.event_id,
        attendee_id=registration.attendee_id,
        status=registration.status,
        registered_at=registration.registered_at,
        cancelled_at=registration.cancelled_at,
        attendee=AttendeeSummary.model_validate(registration.attendee),
        event=EventBriefSummary.model_validate(registration.event),
    )


def register_for_event(
    db: Session,
    event_id: uuid.UUID,
    attendee: User,
) -> tuple[EventRegistration, bool]:
    """Register an ATTENDEE for a published event inside one locked transaction.

    Uses ``SELECT ... FOR UPDATE`` on the target ``Event`` row so concurrent
    PostgreSQL requests serialize their capacity check and insert/reactivation.

    Returns ``(registration, is_created)`` where ``is_created`` is ``False``
    when a previously cancelled registration is reactivated.
    """
    if attendee.role != UserRole.ATTENDEE:
        raise ForbiddenError("Only attendee accounts may register for events.")

    try:
        # Row-level lock on PostgreSQL prevents concurrent overbooking.
        event = db.execute(
            select(Event).where(Event.id == event_id).with_for_update()
        ).scalar_one_or_none()
        if event is None:
            raise NotFoundError("Event not found.")

        if event.status != EventStatus.PUBLISHED:
            raise ConflictError("Registration is only allowed for published events.")

        now = datetime.now(UTC)
        start_dt = ensure_utc(event.start_datetime)
        deadline_dt = ensure_utc(event.registration_deadline)
        assert start_dt is not None and deadline_dt is not None

        if start_dt <= now:
            raise ConflictError("Cannot register for an event that has already started.")
        if deadline_dt < now:
            raise ConflictError("Registration deadline for this event has passed.")

        existing = db.execute(
            select(EventRegistration).where(
                EventRegistration.event_id == event_id,
                EventRegistration.attendee_id == attendee.id,
            )
        ).scalar_one_or_none()

        if existing is not None and existing.status == RegistrationStatus.CONFIRMED:
            raise ConflictError("You are already registered for this event.")

        confirmed_count = _count_confirmed(db, event_id)
        if confirmed_count >= event.total_capacity:
            raise ConflictError("This event has reached full capacity.")

        if existing is not None:
            # Reactivate previously cancelled registration record.
            existing.status = RegistrationStatus.CONFIRMED
            existing.cancelled_at = None
            existing.registered_at = now
            db.commit()
            db.refresh(existing)
            return existing, False

        registration = EventRegistration(
            event_id=event_id,
            attendee_id=attendee.id,
            status=RegistrationStatus.CONFIRMED,
            registered_at=now,
            cancelled_at=None,
        )
        db.add(registration)
        db.commit()
        db.refresh(registration)
        return registration, True
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("Registration conflict occurred. Please retry.") from exc
    except Exception:
        db.rollback()
        raise


def cancel_registration(
    db: Session,
    registration_id: uuid.UUID,
    current_user: User,
) -> EventRegistration:
    """Cancel an active registration while preserving history via status update."""
    try:
        registration = db.execute(
            select(EventRegistration)
            .options(joinedload(EventRegistration.event))
            .where(EventRegistration.id == registration_id)
        ).scalar_one_or_none()
        if registration is None:
            raise NotFoundError("Registration not found.")

        is_admin = current_user.role == UserRole.ADMIN
        is_owner = (
            current_user.role == UserRole.ATTENDEE
            and registration.attendee_id == current_user.id
        )
        if not (is_admin or is_owner):
            raise ForbiddenError("You do not have permission to cancel this registration.")

        if registration.status == RegistrationStatus.CANCELLED:
            raise ConflictError("Registration is already cancelled.")

        now = datetime.now(UTC)
        start_dt = ensure_utc(registration.event.start_datetime)
        assert start_dt is not None
        if start_dt <= now:
            raise ConflictError("Cannot cancel a registration after the event has started.")

        # Lock event row to serialize concurrent cancel/re-register capacity transitions.
        db.execute(select(Event.id).where(Event.id == registration.event_id).with_for_update())

        registration.status = RegistrationStatus.CANCELLED
        registration.cancelled_at = now
        db.commit()
        db.refresh(registration)
        return registration
    except Exception:
        db.rollback()
        raise


def list_my_registrations(
    db: Session,
    attendee: User,
    *,
    page: int = 1,
    page_size: int = 20,
    status_filter: RegistrationStatus | None = None,
) -> PaginatedRegistrationsResponse:
    """Return paginated registrations belonging to the authenticated attendee."""
    filters = [EventRegistration.attendee_id == attendee.id]
    if status_filter is not None:
        filters.append(EventRegistration.status == status_filter)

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
    return PaginatedRegistrationsResponse(
        items=[_serialize_detail(row) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def list_event_registrations(
    db: Session,
    event_id: uuid.UUID,
    current_user: User,
    *,
    page: int = 1,
    page_size: int = 20,
    status_filter: RegistrationStatus | None = None,
) -> PaginatedRegistrationsResponse:
    """Return the paginated attendee roster for an event (Admin or owning Organizer)."""
    event = db.execute(select(Event).where(Event.id == event_id)).scalar_one_or_none()
    if event is None:
        raise NotFoundError("Event not found.")
    ensure_can_manage_event(event, current_user)

    filters = [EventRegistration.event_id == event_id]
    if status_filter is not None:
        filters.append(EventRegistration.status == status_filter)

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
    return PaginatedRegistrationsResponse(
        items=[_serialize_detail(row) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def get_registration_detail(
    db: Session,
    registration_id: uuid.UUID,
    current_user: User,
) -> RegistrationDetailResponse:
    """Return safe registration details enforcing attendee, owner, and admin access."""
    registration = db.execute(
        select(EventRegistration)
        .options(
            joinedload(EventRegistration.attendee),
            joinedload(EventRegistration.event),
        )
        .where(EventRegistration.id == registration_id)
    ).scalar_one_or_none()
    if registration is None:
        raise NotFoundError("Registration not found.")

    is_admin = current_user.role == UserRole.ADMIN
    is_attendee_owner = registration.attendee_id == current_user.id
    is_event_owner = (
        current_user.role == UserRole.ORGANIZER
        and registration.event.organizer_id == current_user.id
    )
    if not (is_admin or is_attendee_owner or is_event_owner):
        raise ForbiddenError("You do not have permission to view this registration.")

    return _serialize_detail(registration)


def get_event_availability(
    db: Session,
    event_id: uuid.UUID,
) -> EventAvailabilityResponse:
    """Return public capacity and availability summary without attendee info."""
    event = db.execute(select(Event).where(Event.id == event_id)).scalar_one_or_none()
    if event is None or event.status != EventStatus.PUBLISHED:
        raise NotFoundError("Event not found.")

    confirmed = _count_confirmed(db, event_id)
    remaining = max(event.total_capacity - confirmed, 0)
    now = datetime.now(UTC)
    start_dt = ensure_utc(event.start_datetime)
    deadline_dt = ensure_utc(event.registration_deadline)
    assert start_dt is not None and deadline_dt is not None

    if start_dt <= now:
        availability_status = "STARTED"
        is_available = False
    elif deadline_dt < now:
        availability_status = "DEADLINE_PASSED"
        is_available = False
    elif remaining == 0:
        availability_status = "FULL"
        is_available = False
    else:
        availability_status = "OPEN"
        is_available = True

    return EventAvailabilityResponse(
        event_id=event.id,
        total_capacity=event.total_capacity,
        confirmed_registrations=confirmed,
        remaining_capacity=remaining,
        is_available=is_available,
        availability_status=availability_status,
    )
