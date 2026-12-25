"""Business logic for event CRUD, discovery filtering, ownership, and lifecycle."""

import math
import uuid
from datetime import UTC, datetime
from typing import Literal

from sqlalchemy import case, exists, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload, selectinload

from app.models.enums import EventStatus, RegistrationStatus, UserRole
from app.models.event import Event
from app.models.event_category import EventCategory
from app.models.event_category_link import EventCategoryLink
from app.models.event_registration import EventRegistration
from app.models.mixins import ensure_utc, normalize_category_name, normalize_slug
from app.models.user import User
from app.schemas.category import CategoryResponse
from app.schemas.event import (
    EventCreateRequest,
    EventDetailResponse,
    EventImageResponse,
    EventManagementAnalyticsResponse,
    EventPerformanceSummary,
    EventSummaryResponse,
    EventUpdateRequest,
    OrganizerSummary,
    PaginatedEventsResponse,
)
from app.services.exceptions import (
    ConflictError,
    DomainValidationError,
    ForbiddenError,
    NotFoundError,
)


def _event_load_options() -> tuple:
    return (
        joinedload(Event.organizer),
        selectinload(Event.category_links).selectinload(EventCategoryLink.category),
        selectinload(Event.images),
    )


def ensure_can_manage_event(event: Event, user: User) -> None:
    """Enforce that only an ADMIN or the owning ORGANIZER may manage an event."""
    if user.role == UserRole.ADMIN:
        return
    if user.role == UserRole.ORGANIZER and event.organizer_id == user.id:
        return
    raise ForbiddenError("You do not have permission to manage this event.")


def get_event_with_relations(db: Session, event_id: uuid.UUID) -> Event | None:
    """Fetch a single event with organizer, categories, and images eagerly loaded."""
    stmt = (
        select(Event)
        .options(*_event_load_options())
        .where(Event.id == event_id)
    )
    return db.execute(stmt).unique().scalar_one_or_none()


def _resolve_categories(db: Session, category_ids: list[uuid.UUID]) -> list[EventCategory]:
    if not category_ids:
        return []
    unique_ids = list(dict.fromkeys(category_ids))
    found = list(
        db.execute(select(EventCategory).where(EventCategory.id.in_(unique_ids)))
        .scalars()
        .all()
    )
    if len(found) != len(unique_ids):
        raise DomainValidationError("One or more referenced categories do not exist.")
    return found


def _generate_unique_slug(db: Session, base_slug: str) -> str:
    candidate = normalize_slug(base_slug)
    if len(candidate) < 3:
        candidate = f"event-{uuid.uuid4().hex[:8]}"
    existing = set(
        db.execute(
            select(Event.slug).where(
                or_(Event.slug == candidate, Event.slug.like(f"{candidate}-%"))
            )
        )
        .scalars()
        .all()
    )
    if candidate not in existing:
        return candidate
    suffix = 2
    while f"{candidate}-{suffix}" in existing:
        suffix += 1
    return f"{candidate}-{suffix}"


def _escape_like(term: str) -> str:
    """Escape SQL LIKE wildcard characters so user input matches literally."""
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _make_short_description(description: str, limit: int = 180) -> str:
    cleaned = " ".join(description.split())
    if len(cleaned) <= limit:
        return cleaned
    return f"{cleaned[:limit].rstrip()}..."


def _confirmed_count_subquery():
    return (
        select(
            EventRegistration.event_id.label("event_id"),
            func.count(EventRegistration.id).label("confirmed_count"),
        )
        .where(EventRegistration.status == RegistrationStatus.CONFIRMED)
        .group_by(EventRegistration.event_id)
        .subquery()
    )


def _serialize_summary(event: Event, confirmed_count: int = 0) -> EventSummaryResponse:
    categories = [
        CategoryResponse.model_validate(link.category)
        for link in sorted(event.category_links, key=lambda lnk: lnk.category.name)
    ]
    images = [
        EventImageResponse.model_validate(img)
        for img in sorted(event.images, key=lambda im: im.display_order)
    ]
    primary_image_url = images[0].image_url if images else None
    remaining = max(event.total_capacity - confirmed_count, 0)
    return EventSummaryResponse(
        id=event.id,
        title=event.title,
        slug=event.slug,
        short_description=_make_short_description(event.description),
        venue=event.venue,
        city=event.city,
        start_datetime=event.start_datetime,
        end_datetime=event.end_datetime,
        registration_deadline=event.registration_deadline,
        total_capacity=event.total_capacity,
        confirmed_registrations=confirmed_count,
        remaining_capacity=remaining,
        status=event.status,
        organizer=OrganizerSummary.model_validate(event.organizer),
        categories=categories,
        images=images,
        primary_image_url=primary_image_url,
    )


def _serialize_detail(db: Session, event: Event) -> EventDetailResponse:
    confirmed = db.execute(
        select(func.count(EventRegistration.id)).where(
            EventRegistration.event_id == event.id,
            EventRegistration.status == RegistrationStatus.CONFIRMED,
        )
    ).scalar_one()
    summary = _serialize_summary(event, confirmed_count=confirmed)
    return EventDetailResponse(
        **summary.model_dump(),
        description=event.description,
        created_at=event.created_at,
        updated_at=event.updated_at,
    )


def create_event(
    db: Session,
    current_user: User,
    payload: EventCreateRequest,
) -> EventDetailResponse:
    """Create a new event in DRAFT status."""
    if current_user.role == UserRole.ORGANIZER:
        if payload.organizer_id is not None and payload.organizer_id != current_user.id:
            raise ForbiddenError("Organizers cannot assign events to another organizer.")
        owner_id = current_user.id
    elif current_user.role == UserRole.ADMIN:
        if payload.organizer_id is not None:
            owner = db.execute(
                select(User).where(User.id == payload.organizer_id)
            ).scalar_one_or_none()
            if owner is None:
                raise DomainValidationError("Specified organizer does not exist.")
            owner_id = owner.id
        else:
            owner_id = current_user.id
    else:
        raise ForbiddenError("Insufficient permissions.")

    categories = _resolve_categories(db, payload.category_ids)

    if payload.slug is not None:
        slug = payload.slug
        exists = db.execute(select(Event.id).where(Event.slug == slug)).scalar_one_or_none()
        if exists is not None:
            raise ConflictError("An event with this slug already exists.")
    else:
        slug = _generate_unique_slug(db, payload.title)

    event = Event(
        organizer_id=owner_id,
        title=payload.title,
        slug=slug,
        description=payload.description,
        venue=payload.venue,
        city=payload.city,
        start_datetime=payload.start_datetime,
        end_datetime=payload.end_datetime,
        registration_deadline=payload.registration_deadline,
        total_capacity=payload.total_capacity,
        status=EventStatus.DRAFT,
    )
    db.add(event)
    db.flush()

    for category in categories:
        db.add(EventCategoryLink(event_id=event.id, category_id=category.id))

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("Unable to create event due to a constraint conflict.") from exc

    loaded = get_event_with_relations(db, event.id)
    assert loaded is not None
    return _serialize_detail(db, loaded)


def list_events(
    db: Session,
    *,
    page: int = 1,
    page_size: int = 20,
    city: str | None = None,
    location: str | None = None,
    category: str | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    search: str | None = None,
    organizer_id: uuid.UUID | None = None,
    availability: Literal["available", "full"] | None = None,
    sort_by: Literal["date", "newest", "popularity"] = "date",
    sort_order: Literal["asc", "desc"] = "asc",
    future_only: bool = False,
) -> PaginatedEventsResponse:
    """List publicly visible PUBLISHED events with search, filtering, sorting, and pagination."""
    effective_start = ensure_utc(start_date if start_date is not None else date_from)
    effective_end = ensure_utc(end_date if end_date is not None else date_to)
    if (
        effective_start is not None
        and effective_end is not None
        and effective_start > effective_end
    ):
        raise DomainValidationError("start_date must not be after end_date.")

    confirmed_subq = _confirmed_count_subquery()
    confirmed_expr = func.coalesce(confirmed_subq.c.confirmed_count, 0)

    filters = [Event.status == EventStatus.PUBLISHED]

    if future_only:
        filters.append(Event.start_datetime > datetime.now(UTC))

    if city and city.strip():
        filters.append(func.lower(Event.city) == city.strip().lower())

    if location and location.strip():
        loc_pattern = f"%{_escape_like(location.strip().lower())}%"
        filters.append(
            or_(
                func.lower(Event.city).like(loc_pattern, escape="\\"),
                func.lower(Event.venue).like(loc_pattern, escape="\\"),
            )
        )

    if effective_start is not None:
        filters.append(Event.start_datetime >= effective_start)
    if effective_end is not None:
        filters.append(Event.start_datetime <= effective_end)

    if organizer_id is not None:
        filters.append(Event.organizer_id == organizer_id)

    if search and search.strip():
        pattern = f"%{_escape_like(search.strip().lower())}%"
        filters.append(
            or_(
                func.lower(Event.title).like(pattern, escape="\\"),
                func.lower(Event.description).like(pattern, escape="\\"),
                func.lower(Event.venue).like(pattern, escape="\\"),
                func.lower(Event.city).like(pattern, escape="\\"),
            )
        )

    if category and category.strip():
        raw_cat = category.strip()
        norm_name = normalize_category_name(raw_cat)
        slug_as_name = normalize_category_name(raw_cat.replace("-", " "))
        cat_candidates = list({norm_name, slug_as_name})
        cat_exists = exists(
            select(1)
            .select_from(EventCategoryLink)
            .join(EventCategory, EventCategory.id == EventCategoryLink.category_id)
            .where(
                EventCategoryLink.event_id == Event.id,
                EventCategory.name.in_(cat_candidates),
            )
        )
        filters.append(cat_exists)

    if availability == "available":
        filters.append(confirmed_expr < Event.total_capacity)
    elif availability == "full":
        filters.append(confirmed_expr >= Event.total_capacity)

    if sort_by == "newest":
        primary_col = Event.created_at
    elif sort_by == "popularity":
        primary_col = confirmed_expr
    else:
        primary_col = Event.start_datetime

    primary_order = primary_col.desc() if sort_order == "desc" else primary_col.asc()
    order_clauses = [primary_order]
    if sort_by == "popularity":
        order_clauses.append(Event.start_datetime.asc())
    order_clauses.append(Event.id.asc())

    count_stmt = (
        select(func.count(Event.id))
        .select_from(Event)
        .outerjoin(confirmed_subq, Event.id == confirmed_subq.c.event_id)
        .where(*filters)
    )
    total = db.execute(count_stmt).scalar_one()

    offset = (page - 1) * page_size
    data_stmt = (
        select(Event, confirmed_expr.label("confirmed_count"))
        .outerjoin(confirmed_subq, Event.id == confirmed_subq.c.event_id)
        .options(*_event_load_options())
        .where(*filters)
        .order_by(*order_clauses)
        .offset(offset)
        .limit(page_size)
    )
    rows = db.execute(data_stmt).unique().all()

    total_pages = math.ceil(total / page_size) if total > 0 else 0
    return PaginatedEventsResponse(
        items=[_serialize_summary(event, confirmed_count=count) for event, count in rows],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def list_managed_events(
    db: Session,
    current_user: User,
    *,
    page: int = 1,
    page_size: int = 20,
    status_filter: EventStatus | None = None,
    search: str | None = None,
    sort_by: Literal["date", "newest", "popularity"] = "date",
    sort_order: Literal["asc", "desc"] = "desc",
) -> PaginatedEventsResponse:
    """List events across all statuses for ADMIN (all) or ORGANIZER (own only)."""
    if current_user.role not in {UserRole.ADMIN, UserRole.ORGANIZER}:
        raise ForbiddenError("Insufficient permissions.")

    confirmed_subq = _confirmed_count_subquery()
    confirmed_expr = func.coalesce(confirmed_subq.c.confirmed_count, 0)

    filters = []
    if current_user.role == UserRole.ORGANIZER:
        filters.append(Event.organizer_id == current_user.id)
    if status_filter is not None:
        filters.append(Event.status == status_filter)
    if search and search.strip():
        pattern = f"%{_escape_like(search.strip().lower())}%"
        filters.append(
            or_(
                func.lower(Event.title).like(pattern, escape="\\"),
                func.lower(Event.description).like(pattern, escape="\\"),
                func.lower(Event.venue).like(pattern, escape="\\"),
                func.lower(Event.city).like(pattern, escape="\\"),
            )
        )

    if sort_by == "newest":
        primary_col = Event.created_at
    elif sort_by == "popularity":
        primary_col = confirmed_expr
    else:
        primary_col = Event.start_datetime

    primary_order = primary_col.desc() if sort_order == "desc" else primary_col.asc()
    order_clauses = [primary_order, Event.id.asc()]

    count_stmt = (
        select(func.count(Event.id))
        .select_from(Event)
        .outerjoin(confirmed_subq, Event.id == confirmed_subq.c.event_id)
        .where(*filters)
    )
    total = db.execute(count_stmt).scalar_one()

    offset = (page - 1) * page_size
    data_stmt = (
        select(Event, confirmed_expr.label("confirmed_count"))
        .outerjoin(confirmed_subq, Event.id == confirmed_subq.c.event_id)
        .options(*_event_load_options())
        .where(*filters)
        .order_by(*order_clauses)
        .offset(offset)
        .limit(page_size)
    )
    rows = db.execute(data_stmt).unique().all()

    total_pages = math.ceil(total / page_size) if total > 0 else 0
    return PaginatedEventsResponse(
        items=[_serialize_summary(event, confirmed_count=count) for event, count in rows],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def get_managed_events_analytics(
    db: Session,
    current_user: User,
) -> EventManagementAnalyticsResponse:
    """Aggregate scoped event and registration metrics without fetching all rows.

    Scope: ADMIN sees every event; ORGANIZER sees only events they own. Uses
    constant-count aggregate queries and per-event grouped counts (no N+1).
    """
    if current_user.role not in {UserRole.ADMIN, UserRole.ORGANIZER}:
        raise ForbiddenError("Insufficient permissions.")

    now = datetime.now(UTC)
    scope_filters = []
    if current_user.role == UserRole.ORGANIZER:
        scope_filters.append(Event.organizer_id == current_user.id)

    is_upcoming_published = (Event.status == EventStatus.PUBLISHED) & (
        Event.start_datetime > now
    )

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
                func.sum(case((is_upcoming_published, 1), else_=0)), 0
            ).label("upcoming_published"),
            func.coalesce(
                func.sum(
                    case((Event.status == EventStatus.PUBLISHED, Event.total_capacity), else_=0)
                ),
                0,
            ).label("published_capacity"),
            func.coalesce(
                func.sum(case((is_upcoming_published, Event.total_capacity), else_=0)), 0
            ).label("upcoming_published_capacity"),
        ).where(*scope_filters)
    ).one()

    reg_row = db.execute(
        select(
            func.coalesce(
                func.sum(
                    case(
                        (EventRegistration.status == RegistrationStatus.CONFIRMED, 1),
                        else_=0,
                    )
                ),
                0,
            ).label("confirmed"),
            func.coalesce(
                func.sum(
                    case(
                        (EventRegistration.status == RegistrationStatus.CANCELLED, 1),
                        else_=0,
                    )
                ),
                0,
            ).label("cancelled"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            (EventRegistration.status == RegistrationStatus.CONFIRMED)
                            & (Event.status == EventStatus.PUBLISHED),
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("published_confirmed"),
        )
        .select_from(EventRegistration)
        .join(Event, Event.id == EventRegistration.event_id)
        .where(*scope_filters)
    ).one()

    confirmed_agg = func.coalesce(
        func.sum(case((EventRegistration.status == RegistrationStatus.CONFIRMED, 1), else_=0)),
        0,
    )
    cancelled_agg = func.coalesce(
        func.sum(case((EventRegistration.status == RegistrationStatus.CANCELLED, 1), else_=0)),
        0,
    )
    perf_rows = db.execute(
        select(
            Event.id,
            Event.title,
            Event.status,
            Event.start_datetime,
            Event.end_datetime,
            Event.total_capacity,
            confirmed_agg.label("confirmed"),
            cancelled_agg.label("cancelled"),
        )
        .select_from(Event)
        .outerjoin(EventRegistration, EventRegistration.event_id == Event.id)
        .where(*scope_filters)
        .group_by(
            Event.id,
            Event.title,
            Event.status,
            Event.start_datetime,
            Event.end_datetime,
            Event.total_capacity,
        )
        .order_by(confirmed_agg.desc(), Event.start_datetime.asc(), Event.id.asc())
    ).all()

    event_performance: list[EventPerformanceSummary] = []
    available_seats = 0
    for row in perf_rows:
        capacity = int(row.total_capacity)
        confirmed = int(row.confirmed or 0)
        cancelled = int(row.cancelled or 0)
        remaining = max(capacity - confirmed, 0)
        utilization = round((confirmed / capacity) * 100, 1) if capacity > 0 else 0.0
        start_dt = ensure_utc(row.start_datetime)
        is_upcoming = start_dt is not None and start_dt > now
        if row.status == EventStatus.PUBLISHED and is_upcoming:
            available_seats += remaining
        event_performance.append(
            EventPerformanceSummary(
                id=row.id,
                title=row.title,
                status=row.status,
                start_datetime=start_dt,
                end_datetime=ensure_utc(row.end_datetime),
                total_capacity=capacity,
                confirmed_registrations=confirmed,
                cancelled_registrations=cancelled,
                remaining_capacity=remaining,
                utilization_percent=utilization,
                is_upcoming=is_upcoming,
            )
        )

    published_capacity = int(event_row.published_capacity or 0)
    published_confirmed = int(reg_row.published_confirmed or 0)
    published_utilization = (
        round((published_confirmed / published_capacity) * 100, 1)
        if published_capacity > 0
        else 0.0
    )

    return EventManagementAnalyticsResponse(
        scope=current_user.role.value,
        total_events=int(event_row.total or 0),
        draft_events=int(event_row.draft or 0),
        published_events=int(event_row.published or 0),
        cancelled_events=int(event_row.cancelled or 0),
        completed_events=int(event_row.completed or 0),
        upcoming_published_events=int(event_row.upcoming_published or 0),
        total_confirmed_registrations=int(reg_row.confirmed or 0),
        total_cancelled_registrations=int(reg_row.cancelled or 0),
        published_capacity=published_capacity,
        published_confirmed_registrations=published_confirmed,
        published_utilization_percent=published_utilization,
        upcoming_published_capacity=int(event_row.upcoming_published_capacity or 0),
        available_seats=available_seats,
        event_performance=event_performance,
    )


def get_event_detail(
    db: Session,
    event_id: uuid.UUID,
    current_user: User | None,
) -> EventDetailResponse:
    """Return event details enforcing visibility rules for non-published events."""
    event = get_event_with_relations(db, event_id)
    if event is None:
        raise NotFoundError("Event not found.")

    if event.status != EventStatus.PUBLISHED:
        if current_user is None:
            raise NotFoundError("Event not found.")
        if current_user.role != UserRole.ADMIN and event.organizer_id != current_user.id:
            raise NotFoundError("Event not found.")

    return _serialize_detail(db, event)


def update_event(
    db: Session,
    event_id: uuid.UUID,
    current_user: User,
    payload: EventUpdateRequest,
) -> EventDetailResponse:
    """Partially update an event while preserving date and registration integrity."""
    event = get_event_with_relations(db, event_id)
    if event is None:
        raise NotFoundError("Event not found.")
    ensure_can_manage_event(event, current_user)

    if event.status == EventStatus.COMPLETED:
        raise ConflictError("Completed events cannot be modified.")

    update_data = payload.model_dump(exclude_unset=True)
    new_category_ids = update_data.pop("category_ids", None)

    new_start = ensure_utc(update_data.get("start_datetime", event.start_datetime))
    new_end = ensure_utc(update_data.get("end_datetime", event.end_datetime))
    new_deadline = ensure_utc(
        update_data.get("registration_deadline", event.registration_deadline)
    )
    assert new_start is not None and new_end is not None and new_deadline is not None

    if new_end <= new_start:
        raise DomainValidationError("end_datetime must be after start_datetime.")
    if new_deadline > new_start:
        raise DomainValidationError("registration_deadline must not be after start_datetime.")

    if "total_capacity" in update_data:
        confirmed = db.execute(
            select(func.count(EventRegistration.id)).where(
                EventRegistration.event_id == event.id,
                EventRegistration.status == RegistrationStatus.CONFIRMED,
            )
        ).scalar_one()
        if update_data["total_capacity"] < confirmed:
            raise ConflictError(
                "total_capacity cannot be less than the number of confirmed registrations."
            )

    if "slug" in update_data and update_data["slug"] is not None:
        slug_conflict = db.execute(
            select(Event.id).where(Event.slug == update_data["slug"], Event.id != event.id)
        ).scalar_one_or_none()
        if slug_conflict is not None:
            raise ConflictError("An event with this slug already exists.")

    for field, value in update_data.items():
        if value is not None:
            setattr(event, field, value)

    if new_category_ids is not None:
        categories = _resolve_categories(db, new_category_ids)
        event.category_links.clear()
        db.flush()
        for category in categories:
            event.category_links.append(
                EventCategoryLink(event_id=event.id, category_id=category.id)
            )

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("Unable to update event due to a constraint conflict.") from exc

    loaded = get_event_with_relations(db, event.id)
    assert loaded is not None
    return _serialize_detail(db, loaded)


def delete_event(db: Session, event_id: uuid.UUID, current_user: User) -> None:
    """Delete an event only when it has no registration history."""
    event = db.execute(select(Event).where(Event.id == event_id)).scalar_one_or_none()
    if event is None:
        raise NotFoundError("Event not found.")
    ensure_can_manage_event(event, current_user)

    reg_count = db.execute(
        select(func.count(EventRegistration.id)).where(EventRegistration.event_id == event_id)
    ).scalar_one()
    if reg_count > 0:
        raise ConflictError(
            "Events with existing registrations cannot be deleted. Cancel the event instead."
        )

    db.delete(event)
    db.commit()


def publish_event(
    db: Session,
    event_id: uuid.UUID,
    current_user: User,
) -> EventDetailResponse:
    """Transition a valid future DRAFT event to PUBLISHED."""
    event = get_event_with_relations(db, event_id)
    if event is None:
        raise NotFoundError("Event not found.")
    ensure_can_manage_event(event, current_user)

    if event.status != EventStatus.DRAFT:
        raise ConflictError(
            f"Only DRAFT events can be published (current status: {event.status.value})."
        )

    now = datetime.now(UTC)
    start_dt = ensure_utc(event.start_datetime)
    end_dt = ensure_utc(event.end_datetime)
    deadline_dt = ensure_utc(event.registration_deadline)
    assert start_dt is not None and end_dt is not None and deadline_dt is not None

    if start_dt <= now:
        raise DomainValidationError("Cannot publish an event whose start date is in the past.")
    if deadline_dt < now:
        raise DomainValidationError("Cannot publish an event after its registration deadline.")
    if end_dt <= start_dt:
        raise DomainValidationError("end_datetime must be after start_datetime.")
    if event.total_capacity <= 0:
        raise DomainValidationError("total_capacity must be positive.")

    event.status = EventStatus.PUBLISHED
    db.commit()

    loaded = get_event_with_relations(db, event.id)
    assert loaded is not None
    return _serialize_detail(db, loaded)


def cancel_event(
    db: Session,
    event_id: uuid.UUID,
    current_user: User,
) -> EventDetailResponse:
    """Transition a DRAFT or PUBLISHED event to CANCELLED."""
    event = get_event_with_relations(db, event_id)
    if event is None:
        raise NotFoundError("Event not found.")
    ensure_can_manage_event(event, current_user)

    if event.status not in {EventStatus.DRAFT, EventStatus.PUBLISHED}:
        raise ConflictError(
            f"Event with status {event.status.value} cannot be cancelled."
        )

    event.status = EventStatus.CANCELLED
    db.commit()

    loaded = get_event_with_relations(db, event.id)
    assert loaded is not None
    return _serialize_detail(db, loaded)
