"""Event CRUD, lifecycle, discovery, and event image routes."""

import uuid
from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.api.dependencies.auth import (
    get_current_user,
    get_optional_current_user,
    require_roles,
)
from app.core.rate_limit import rate_limit_dependency
from app.db.session import get_db
from app.models.enums import EventStatus, RegistrationStatus, UserRole
from app.models.user import User
from app.schemas.auth import ErrorDetailResponse
from app.schemas.event import (
    EventCreateRequest,
    EventDetailResponse,
    EventImageCreateRequest,
    EventImageResponse,
    EventImageUpdateRequest,
    EventManagementAnalyticsResponse,
    EventUpdateRequest,
    PaginatedEventsResponse,
)
from app.schemas.registration import (
    EventAvailabilityResponse,
    PaginatedRegistrationsResponse,
)
from app.services.event_service import (
    cancel_event,
    create_event,
    delete_event,
    get_event_detail,
    get_managed_events_analytics,
    list_events,
    list_managed_events,
    publish_event,
    update_event,
)
from app.services.exceptions import (
    ConflictError,
    DomainValidationError,
    ForbiddenError,
    NotFoundError,
    ServiceError,
)
from app.services.image_service import (
    add_event_image,
    delete_event_image,
    update_event_image,
)
from app.services.registration_service import (
    get_event_availability,
    list_event_registrations,
)

router = APIRouter(prefix="/events", tags=["events"])

_discovery_rate_limit = rate_limit_dependency(
    "event_discovery", "rate_limit_discovery", "rate_limit_discovery_window_seconds"
)


def _raise_http_for_service_error(exc: ServiceError) -> None:
    if isinstance(exc, NotFoundError):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    if isinstance(exc, ForbiddenError):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    if isinstance(exc, ConflictError):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    if isinstance(exc, DomainValidationError):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post(
    "/",
    response_model=EventDetailResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a draft event (Admin or Organizer)",
    responses={
        status.HTTP_400_BAD_REQUEST: {"model": ErrorDetailResponse},
        status.HTTP_403_FORBIDDEN: {"model": ErrorDetailResponse},
        status.HTTP_409_CONFLICT: {"model": ErrorDetailResponse},
    },
)
def create_new_event(
    payload: EventCreateRequest,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[
        User, Depends(require_roles(UserRole.ADMIN, UserRole.ORGANIZER))
    ],
) -> EventDetailResponse:
    try:
        return create_event(db, current_user, payload)
    except ServiceError as exc:
        _raise_http_for_service_error(exc)
        raise  # pragma: no cover


@router.get(
    "/",
    response_model=PaginatedEventsResponse,
    summary="List published events with advanced search, filtering, sorting, and pagination",
    dependencies=[Depends(_discovery_rate_limit)],
    responses={
        status.HTTP_400_BAD_REQUEST: {"model": ErrorDetailResponse},
        status.HTTP_429_TOO_MANY_REQUESTS: {"model": ErrorDetailResponse},
    },
)
def list_published_events(
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    city: Annotated[str | None, Query(max_length=120)] = None,
    location: Annotated[str | None, Query(max_length=200)] = None,
    category: Annotated[str | None, Query(max_length=80)] = None,
    date_from: Annotated[datetime | None, Query()] = None,
    date_to: Annotated[datetime | None, Query()] = None,
    start_date: Annotated[datetime | None, Query()] = None,
    end_date: Annotated[datetime | None, Query()] = None,
    search: Annotated[str | None, Query(max_length=150)] = None,
    organizer_id: Annotated[uuid.UUID | None, Query()] = None,
    availability: Annotated[Literal["available", "full"] | None, Query()] = None,
    sort_by: Annotated[Literal["date", "newest", "popularity"], Query()] = "date",
    sort_order: Annotated[Literal["asc", "desc"], Query()] = "asc",
) -> PaginatedEventsResponse:
    """Public discovery endpoint returning only PUBLISHED events."""
    try:
        return list_events(
            db,
            page=page,
            page_size=page_size,
            city=city,
            location=location,
            category=category,
            date_from=date_from,
            date_to=date_to,
            start_date=start_date,
            end_date=end_date,
            search=search,
            organizer_id=organizer_id,
            availability=availability,
            sort_by=sort_by,
            sort_order=sort_order,
        )
    except ServiceError as exc:
        _raise_http_for_service_error(exc)
        raise  # pragma: no cover


@router.get(
    "/upcoming",
    response_model=PaginatedEventsResponse,
    summary="List upcoming published events ordered by nearest start date",
    dependencies=[Depends(_discovery_rate_limit)],
)
def list_upcoming_events(
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> PaginatedEventsResponse:
    """Return published future events ordered chronologically."""
    return list_events(
        db,
        page=page,
        page_size=page_size,
        sort_by="date",
        sort_order="asc",
        future_only=True,
    )


@router.get(
    "/popular",
    response_model=PaginatedEventsResponse,
    summary="List published events ordered by confirmed registration count",
    dependencies=[Depends(_discovery_rate_limit)],
)
def list_popular_events(
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> PaginatedEventsResponse:
    """Return published events ordered by confirmed registration popularity."""
    return list_events(
        db,
        page=page,
        page_size=page_size,
        sort_by="popularity",
        sort_order="desc",
    )


@router.get(
    "/manage",
    response_model=PaginatedEventsResponse,
    summary="List managed events across all statuses (Admin: all, Organizer: own)",
    responses={status.HTTP_403_FORBIDDEN: {"model": ErrorDetailResponse}},
)
def list_events_for_management(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[
        User, Depends(require_roles(UserRole.ADMIN, UserRole.ORGANIZER))
    ],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    status_filter: Annotated[EventStatus | None, Query(alias="status")] = None,
    search: Annotated[str | None, Query(max_length=150)] = None,
    sort_by: Annotated[Literal["date", "newest", "popularity"], Query()] = "date",
    sort_order: Annotated[Literal["asc", "desc"], Query()] = "desc",
) -> PaginatedEventsResponse:
    """Authenticated management list including DRAFT, PUBLISHED, CANCELLED, and COMPLETED."""
    return list_managed_events(
        db,
        current_user,
        page=page,
        page_size=page_size,
        status_filter=status_filter,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
    )


@router.get(
    "/manage/analytics",
    response_model=EventManagementAnalyticsResponse,
    summary="Get scoped event and registration analytics (Admin: all, Organizer: own)",
    responses={status.HTTP_403_FORBIDDEN: {"model": ErrorDetailResponse}},
)
def read_managed_events_analytics(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[
        User, Depends(require_roles(UserRole.ADMIN, UserRole.ORGANIZER))
    ],
) -> EventManagementAnalyticsResponse:
    """Return aggregate metrics across all scoped events, independent of pagination."""
    return get_managed_events_analytics(db, current_user)


@router.get(
    "/{event_id}",
    response_model=EventDetailResponse,
    summary="Get event details",
    responses={status.HTTP_404_NOT_FOUND: {"model": ErrorDetailResponse}},
)
def get_event(
    event_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User | None, Depends(get_optional_current_user)],
) -> EventDetailResponse:
    try:
        return get_event_detail(db, event_id, current_user)
    except ServiceError as exc:
        _raise_http_for_service_error(exc)
        raise  # pragma: no cover


@router.patch(
    "/{event_id}",
    response_model=EventDetailResponse,
    summary="Update an event (Admin or owning Organizer)",
    responses={
        status.HTTP_400_BAD_REQUEST: {"model": ErrorDetailResponse},
        status.HTTP_403_FORBIDDEN: {"model": ErrorDetailResponse},
        status.HTTP_404_NOT_FOUND: {"model": ErrorDetailResponse},
        status.HTTP_409_CONFLICT: {"model": ErrorDetailResponse},
    },
)
def patch_event(
    event_id: uuid.UUID,
    payload: EventUpdateRequest,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> EventDetailResponse:
    try:
        return update_event(db, event_id, current_user, payload)
    except ServiceError as exc:
        _raise_http_for_service_error(exc)
        raise  # pragma: no cover


@router.delete(
    "/{event_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete an event without registrations (Admin or owning Organizer)",
    responses={
        status.HTTP_403_FORBIDDEN: {"model": ErrorDetailResponse},
        status.HTTP_404_NOT_FOUND: {"model": ErrorDetailResponse},
        status.HTTP_409_CONFLICT: {"model": ErrorDetailResponse},
    },
)
def remove_event(
    event_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> Response:
    try:
        delete_event(db, event_id, current_user)
    except ServiceError as exc:
        _raise_http_for_service_error(exc)
        raise  # pragma: no cover
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/{event_id}/publish",
    response_model=EventDetailResponse,
    summary="Publish a draft event",
    responses={
        status.HTTP_400_BAD_REQUEST: {"model": ErrorDetailResponse},
        status.HTTP_403_FORBIDDEN: {"model": ErrorDetailResponse},
        status.HTTP_404_NOT_FOUND: {"model": ErrorDetailResponse},
        status.HTTP_409_CONFLICT: {"model": ErrorDetailResponse},
    },
)
def publish_existing_event(
    event_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> EventDetailResponse:
    try:
        return publish_event(db, event_id, current_user)
    except ServiceError as exc:
        _raise_http_for_service_error(exc)
        raise  # pragma: no cover


@router.post(
    "/{event_id}/cancel",
    response_model=EventDetailResponse,
    summary="Cancel a draft or published event",
    responses={
        status.HTTP_403_FORBIDDEN: {"model": ErrorDetailResponse},
        status.HTTP_404_NOT_FOUND: {"model": ErrorDetailResponse},
        status.HTTP_409_CONFLICT: {"model": ErrorDetailResponse},
    },
)
def cancel_existing_event(
    event_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> EventDetailResponse:
    try:
        return cancel_event(db, event_id, current_user)
    except ServiceError as exc:
        _raise_http_for_service_error(exc)
        raise  # pragma: no cover


@router.post(
    "/{event_id}/images",
    response_model=EventImageResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add an image URL to an event",
    responses={
        status.HTTP_403_FORBIDDEN: {"model": ErrorDetailResponse},
        status.HTTP_404_NOT_FOUND: {"model": ErrorDetailResponse},
        status.HTTP_409_CONFLICT: {"model": ErrorDetailResponse},
    },
)
def create_event_image(
    event_id: uuid.UUID,
    payload: EventImageCreateRequest,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> EventImageResponse:
    try:
        image = add_event_image(db, event_id, current_user, payload)
    except ServiceError as exc:
        _raise_http_for_service_error(exc)
        raise  # pragma: no cover
    return EventImageResponse.model_validate(image)


@router.patch(
    "/{event_id}/images/{image_id}",
    response_model=EventImageResponse,
    summary="Update event image alt text or display order",
    responses={
        status.HTTP_403_FORBIDDEN: {"model": ErrorDetailResponse},
        status.HTTP_404_NOT_FOUND: {"model": ErrorDetailResponse},
        status.HTTP_409_CONFLICT: {"model": ErrorDetailResponse},
    },
)
def patch_event_image(
    event_id: uuid.UUID,
    image_id: uuid.UUID,
    payload: EventImageUpdateRequest,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> EventImageResponse:
    try:
        image = update_event_image(db, event_id, image_id, current_user, payload)
    except ServiceError as exc:
        _raise_http_for_service_error(exc)
        raise  # pragma: no cover
    return EventImageResponse.model_validate(image)


@router.delete(
    "/{event_id}/images/{image_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Remove an image from an event",
    responses={
        status.HTTP_403_FORBIDDEN: {"model": ErrorDetailResponse},
        status.HTTP_404_NOT_FOUND: {"model": ErrorDetailResponse},
    },
)
def remove_event_image(
    event_id: uuid.UUID,
    image_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> Response:
    try:
        delete_event_image(db, event_id, image_id, current_user)
    except ServiceError as exc:
        _raise_http_for_service_error(exc)
        raise  # pragma: no cover
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get(
    "/{event_id}/registrations",
    response_model=PaginatedRegistrationsResponse,
    summary="List attendee roster for an event (Admin or owning Organizer)",
    responses={
        status.HTTP_403_FORBIDDEN: {"model": ErrorDetailResponse},
        status.HTTP_404_NOT_FOUND: {"model": ErrorDetailResponse},
    },
)
def read_event_registrations(
    event_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    status_filter: Annotated[RegistrationStatus | None, Query(alias="status")] = None,
) -> PaginatedRegistrationsResponse:
    try:
        return list_event_registrations(
            db,
            event_id,
            current_user,
            page=page,
            page_size=page_size,
            status_filter=status_filter,
        )
    except ServiceError as exc:
        _raise_http_for_service_error(exc)
        raise  # pragma: no cover


@router.get(
    "/{event_id}/availability",
    response_model=EventAvailabilityResponse,
    summary="Get public event capacity and availability",
    responses={status.HTTP_404_NOT_FOUND: {"model": ErrorDetailResponse}},
)
def read_event_availability(
    event_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
) -> EventAvailabilityResponse:
    try:
        return get_event_availability(db, event_id)
    except ServiceError as exc:
        _raise_http_for_service_error(exc)
        raise  # pragma: no cover
