"""Authentication business logic separated from API route handlers."""

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    hash_password,
    verify_dummy_password,
    verify_password,
)
from app.models.enums import UserRole
from app.models.mixins import normalize_email
from app.models.user import User
from app.schemas.auth import LoginRequest, RegisterRequest


class AuthError(Exception):
    """Base error for authentication failures."""


class EmailAlreadyRegisteredError(AuthError):
    """Raised when registering an email that already exists."""


class InvalidCredentialsError(AuthError):
    """Raised when login credentials are invalid."""


class InactiveAccountError(AuthError):
    """Raised when an inactive user attempts to authenticate."""


def register_attendee(db: Session, payload: RegisterRequest) -> tuple[User, str, int]:
    """Register a new ATTENDEE user and return ``(user, access_token, expires_in)``.

    Public registration always assigns ``UserRole.ATTENDEE`` regardless of input
    and relies on the database unique constraint to prevent duplicate races.
    """
    normalized_email = normalize_email(payload.email)
    user = User(
        full_name=payload.full_name,
        email=normalized_email,
        password_hash=hash_password(payload.password),
        role=UserRole.ATTENDEE,
        is_active=True,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise EmailAlreadyRegisteredError(
            "Unable to complete registration with this email."
        ) from exc

    db.refresh(user)
    token, expires_in = create_access_token(user_id=user.id, role=user.role)
    return user, token, expires_in


def authenticate_user(db: Session, payload: LoginRequest) -> tuple[User, str, int]:
    """Authenticate an active user and return ``(user, access_token, expires_in)``."""
    normalized_email = normalize_email(payload.email)
    user = db.execute(select(User).where(User.email == normalized_email)).scalar_one_or_none()

    if user is None:
        verify_dummy_password(payload.password)
        raise InvalidCredentialsError("Invalid email or password.")

    if not verify_password(payload.password, user.password_hash):
        raise InvalidCredentialsError("Invalid email or password.")

    if not user.is_active:
        raise InactiveAccountError("Account is inactive.")

    token, expires_in = create_access_token(user_id=user.id, role=user.role)
    return user, token, expires_in
