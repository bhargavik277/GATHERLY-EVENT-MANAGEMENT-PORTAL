"""Attendee registration and cancellation routes."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.api.dependencies.auth import get_current_user, require_roles
from app.core.rate_limit import rate_limit_dependency
from app.db.session import get_db
from app.models.enums import RegistrationStatus, UserRole
from app.models.user import User
from app.schemas.auth import ErrorDetailResponse
from app.schemas.registration import (
    PaginatedRegistrationsResponse,
    RegistrationCreateRequest,
    RegistrationDetailResponse,
    RegistrationResponse,
)
from app.services.exceptions import (
    ConflictError,
    ForbiddenError,
    NotFoundError,
    ServiceError,
)
from app.services.registration_service import (
    cancel_registration,
    get_registration_detail,
    list_my_registrations,
    register_for_event,
)

router = APIRouter(prefix="/registrations", tags=["registrations"])

_booking_rate_limit = rate_limit_dependency(
    "registration_create", "rate_limit_booking", "rate_limit_booking_window_seconds"
)


def _raise_http(exc: ServiceError) -> None:
    if isinstance(exc, NotFoundError):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    if isinstance(exc, ForbiddenError):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    if isinstance(exc, ConflictError):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post(
    "/",
    response_model=RegistrationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register for a published event (Attendee only)",
    dependencies=[Depends(_booking_rate_limit)],
    responses={
        status.HTTP_200_OK: {
            "model": RegistrationResponse,
            "description": "Previously cancelled registration was reactivated.",
        },
        status.HTTP_403_FORBIDDEN: {"model": ErrorDetailResponse},
        status.HTTP_404_NOT_FOUND: {"model": ErrorDetailResponse},
        status.HTTP_409_CONFLICT: {"model": ErrorDetailResponse},
        status.HTTP_429_TOO_MANY_REQUESTS: {
            "model": ErrorDetailResponse,
            "description": "Too many requests from this client.",
        },
    },
)
def register(
    payload: RegistrationCreateRequest,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(require_roles(UserRole.ATTENDEE))],
) -> RegistrationResponse:
    try:
        registration, is_created = register_for_event(db, payload.event_id, current_user)
    except ServiceError as exc:
        _raise_http(exc)
        raise  # pragma: no cover

    response.status_code = status.HTTP_201_CREATED if is_created else status.HTTP_200_OK
    return RegistrationResponse.model_validate(registration)


@router.get(
    "/my",
    response_model=PaginatedRegistrationsResponse,
    summary="List the authenticated attendee's registrations",
    responses={status.HTTP_403_FORBIDDEN: {"model": ErrorDetailResponse}},
)
def read_my_registrations(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(require_roles(UserRole.ATTENDEE))],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    status_filter: Annotated[RegistrationStatus | None, Query(alias="status")] = None,
) -> PaginatedRegistrationsResponse:
    return list_my_registrations(
        db,
        current_user,
        page=page,
        page_size=page_size,
        status_filter=status_filter,
    )


@router.get(
    "/{registration_id}",
    response_model=RegistrationDetailResponse,
    summary="Get registration details",
    responses={
        status.HTTP_403_FORBIDDEN: {"model": ErrorDetailResponse},
        status.HTTP_404_NOT_FOUND: {"model": ErrorDetailResponse},
    },
)
def read_registration(
    registration_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> RegistrationDetailResponse:
    try:
        return get_registration_detail(db, registration_id, current_user)
    except ServiceError as exc:
        _raise_http(exc)
        raise  # pragma: no cover


@router.post(
    "/{registration_id}/cancel",
    response_model=RegistrationResponse,
    summary="Cancel an active registration",
    responses={
        status.HTTP_403_FORBIDDEN: {"model": ErrorDetailResponse},
        status.HTTP_404_NOT_FOUND: {"model": ErrorDetailResponse},
        status.HTTP_409_CONFLICT: {"model": ErrorDetailResponse},
    },
)
def cancel_existing_registration(
    registration_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> RegistrationResponse:
    try:
        registration = cancel_registration(db, registration_id, current_user)
    except ServiceError as exc:
        _raise_http(exc)
        raise  # pragma: no cover
    return RegistrationResponse.model_validate(registration)
