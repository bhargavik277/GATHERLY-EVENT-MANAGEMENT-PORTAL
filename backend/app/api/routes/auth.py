"""Authentication routes: register, login, and current user profile."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.dependencies.auth import get_current_user
from app.core.rate_limit import rate_limit_dependency
from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import (
    AuthTokenResponse,
    ErrorDetailResponse,
    LoginRequest,
    RegisterRequest,
    UserResponse,
)
from app.services.auth_service import (
    EmailAlreadyRegisteredError,
    InactiveAccountError,
    InvalidCredentialsError,
    authenticate_user,
    register_attendee,
)

router = APIRouter(prefix="/auth", tags=["authentication"])

_register_rate_limit = rate_limit_dependency(
    "auth_register", "rate_limit_register", "rate_limit_register_window_seconds"
)
_login_rate_limit = rate_limit_dependency(
    "auth_login", "rate_limit_login", "rate_limit_login_window_seconds"
)


@router.post(
    "/register",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new attendee account",
    dependencies=[Depends(_register_rate_limit)],
    responses={
        status.HTTP_409_CONFLICT: {
            "model": ErrorDetailResponse,
            "description": "Email address is already registered.",
        },
        status.HTTP_422_UNPROCESSABLE_CONTENT: {
            "description": "Validation error or forbidden extra fields (e.g., role).",
        },
        status.HTTP_429_TOO_MANY_REQUESTS: {
            "model": ErrorDetailResponse,
            "description": "Too many requests from this client.",
        },
    },
)
def register(
    payload: RegisterRequest,
    db: Annotated[Session, Depends(get_db)],
) -> AuthTokenResponse:
    """Create a new ATTENDEE account and return an access token with safe user info."""
    try:
        user, token, expires_in = register_attendee(db, payload)
    except EmailAlreadyRegisteredError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc

    return AuthTokenResponse(
        access_token=token,
        expires_in=expires_in,
        user=UserResponse.model_validate(user),
    )


@router.post(
    "/login",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_200_OK,
    summary="Authenticate and receive a JWT access token",
    dependencies=[Depends(_login_rate_limit)],
    responses={
        status.HTTP_401_UNAUTHORIZED: {
            "model": ErrorDetailResponse,
            "description": "Invalid email or password.",
        },
        status.HTTP_403_FORBIDDEN: {
            "model": ErrorDetailResponse,
            "description": "Account is inactive.",
        },
        status.HTTP_429_TOO_MANY_REQUESTS: {
            "model": ErrorDetailResponse,
            "description": "Too many requests from this client.",
        },
    },
)
def login(
    payload: LoginRequest,
    db: Annotated[Session, Depends(get_db)],
) -> AuthTokenResponse:
    """Authenticate an active user and return a JWT access token."""
    try:
        user, token, expires_in = authenticate_user(db, payload)
    except InvalidCredentialsError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc
    except InactiveAccountError as exc:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=str(exc),
        ) from exc

    return AuthTokenResponse(
        access_token=token,
        expires_in=expires_in,
        user=UserResponse.model_validate(user),
    )


@router.get(
    "/me",
    response_model=UserResponse,
    status_code=status.HTTP_200_OK,
    summary="Get the currently authenticated user",
    responses={
        status.HTTP_401_UNAUTHORIZED: {
            "model": ErrorDetailResponse,
            "description": "Missing, invalid, expired, or inactive-user token.",
        },
    },
)
def read_current_user(
    current_user: Annotated[User, Depends(get_current_user)],
) -> UserResponse:
    """Return the safe profile for the authenticated user."""
    return UserResponse.model_validate(current_user)
