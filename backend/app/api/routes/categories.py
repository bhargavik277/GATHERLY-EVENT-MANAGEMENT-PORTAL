"""Event category management routes."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.api.dependencies.auth import require_roles
from app.db.session import get_db
from app.models.enums import UserRole
from app.models.user import User
from app.schemas.auth import ErrorDetailResponse
from app.schemas.category import (
    CategoryCreateRequest,
    CategoryResponse,
    CategoryUpdateRequest,
)
from app.services.category_service import (
    create_category,
    delete_category,
    list_categories,
    update_category,
)
from app.services.exceptions import ConflictError, NotFoundError

router = APIRouter(prefix="/categories", tags=["categories"])


@router.get(
    "/",
    response_model=list[CategoryResponse],
    summary="List all event categories",
)
def get_categories(db: Annotated[Session, Depends(get_db)]) -> list[CategoryResponse]:
    """Return the public list of normalized event categories."""
    return [CategoryResponse.model_validate(cat) for cat in list_categories(db)]


@router.post(
    "/",
    response_model=CategoryResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create an event category (Admin only)",
    responses={
        status.HTTP_403_FORBIDDEN: {"model": ErrorDetailResponse},
        status.HTTP_409_CONFLICT: {"model": ErrorDetailResponse},
    },
)
def create_new_category(
    payload: CategoryCreateRequest,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[User, Depends(require_roles(UserRole.ADMIN))],
) -> CategoryResponse:
    try:
        category = create_category(db, payload)
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    return CategoryResponse.model_validate(category)


@router.patch(
    "/{category_id}",
    response_model=CategoryResponse,
    summary="Update an event category (Admin only)",
    responses={
        status.HTTP_403_FORBIDDEN: {"model": ErrorDetailResponse},
        status.HTTP_404_NOT_FOUND: {"model": ErrorDetailResponse},
        status.HTTP_409_CONFLICT: {"model": ErrorDetailResponse},
    },
)
def patch_category(
    category_id: uuid.UUID,
    payload: CategoryUpdateRequest,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[User, Depends(require_roles(UserRole.ADMIN))],
) -> CategoryResponse:
    try:
        category = update_category(db, category_id, payload)
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    return CategoryResponse.model_validate(category)


@router.delete(
    "/{category_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete an event category (Admin only)",
    responses={
        status.HTTP_403_FORBIDDEN: {"model": ErrorDetailResponse},
        status.HTTP_404_NOT_FOUND: {"model": ErrorDetailResponse},
        status.HTTP_409_CONFLICT: {"model": ErrorDetailResponse},
    },
)
def remove_category(
    category_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[User, Depends(require_roles(UserRole.ADMIN))],
) -> Response:
    try:
        delete_category(db, category_id)
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    return Response(status_code=status.HTTP_204_NO_CONTENT)
