"""ADMIN-only platform administration endpoints."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies.auth import require_roles
from app.db.session import get_db
from app.models.enums import RegistrationStatus, UserRole
from app.models.user import User
from app.schemas.admin import (
    AdminDashboardResponse,
    AdminUserUpdateRequest,
    PaginatedUsersResponse,
)
from app.schemas.auth import ErrorDetailResponse, UserResponse
from app.schemas.registration import PaginatedRegistrationsResponse
from app.services.admin_service import (
    get_admin_dashboard_metrics,
    list_all_registrations,
    list_users,
    update_user_account,
)
from app.services.exceptions import ConflictError, NotFoundError

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get(
    "/dashboard",
    response_model=AdminDashboardResponse,
    summary="Get platform-wide aggregate metrics (Admin only)",
    responses={status.HTTP_403_FORBIDDEN: {"model": ErrorDetailResponse}},
)
def read_admin_dashboard(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[User, Depends(require_roles(UserRole.ADMIN))],
) -> AdminDashboardResponse:
    return get_admin_dashboard_metrics(db)


@router.get(
    "/users",
    response_model=PaginatedUsersResponse,
    summary="List platform users with search and filters (Admin only)",
    responses={status.HTTP_403_FORBIDDEN: {"model": ErrorDetailResponse}},
)
def read_admin_users(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[User, Depends(require_roles(UserRole.ADMIN))],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    search: Annotated[str | None, Query(max_length=150)] = None,
    role: Annotated[UserRole | None, Query()] = None,
    is_active: Annotated[bool | None, Query()] = None,
) -> PaginatedUsersResponse:
    return list_users(
        db,
        page=page,
        page_size=page_size,
        search=search,
        role=role,
        is_active=is_active,
    )


@router.patch(
    "/users/{user_id}",
    response_model=UserResponse,
    summary="Activate, deactivate, or update role for a user (Admin only)",
    responses={
        status.HTTP_403_FORBIDDEN: {"model": ErrorDetailResponse},
        status.HTTP_404_NOT_FOUND: {"model": ErrorDetailResponse},
        status.HTTP_409_CONFLICT: {"model": ErrorDetailResponse},
    },
)
def patch_admin_user(
    user_id: uuid.UUID,
    payload: AdminUserUpdateRequest,
    db: Annotated[Session, Depends(get_db)],
    current_admin: Annotated[User, Depends(require_roles(UserRole.ADMIN))],
) -> UserResponse:
    try:
        user = update_user_account(db, user_id, current_admin, payload)
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    return UserResponse.model_validate(user)


@router.get(
    "/registrations",
    response_model=PaginatedRegistrationsResponse,
    summary="List platform-wide registrations (Admin only)",
    responses={status.HTTP_403_FORBIDDEN: {"model": ErrorDetailResponse}},
)
def read_admin_registrations(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[User, Depends(require_roles(UserRole.ADMIN))],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    status_filter: Annotated[RegistrationStatus | None, Query(alias="status")] = None,
    event_id: Annotated[uuid.UUID | None, Query()] = None,
) -> PaginatedRegistrationsResponse:
    return list_all_registrations(
        db,
        page=page,
        page_size=page_size,
        status_filter=status_filter,
        event_id=event_id,
    )
