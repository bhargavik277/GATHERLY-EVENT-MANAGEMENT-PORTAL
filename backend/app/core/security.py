"""Security utilities for Argon2id password hashing and JWT access tokens.

Never logs credentials, password hashes, secrets, or encoded tokens.
"""

import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from argon2 import PasswordHasher, Type
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

from app.core.config import (
    is_placeholder_jwt_secret,
    is_production_environment,
    settings,
)
from app.models.enums import UserRole

ALLOWED_JWT_ALGORITHMS = frozenset({"HS256", "HS384", "HS512"})
ACCESS_TOKEN_TYPE = "access"
REQUIRED_JWT_CLAIMS = ("sub", "iat", "exp", "type")

_password_hasher = PasswordHasher(type=Type.ID)
# Precomputed dummy hash used to keep login verification work consistent when an email is unknown.
_DUMMY_PASSWORD_HASH = _password_hasher.hash("gatherly-dummy-verification-secret")


class SecurityConfigError(RuntimeError):
    """Raised when JWT security configuration is invalid."""


class InvalidTokenError(Exception):
    """Raised when a JWT access token fails signature, expiration, or claim checks."""


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using Argon2id."""
    return _password_hasher.hash(plain_password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against a stored Argon2 hash."""
    try:
        return _password_hasher.verify(password_hash, plain_password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def verify_dummy_password(plain_password: str) -> None:
    """Perform an Argon2 verification against a dummy hash for unknown accounts."""
    verify_password(plain_password, _DUMMY_PASSWORD_HASH)


def _get_jwt_algorithm() -> str:
    algorithm = settings.jwt_algorithm.strip().upper()
    if algorithm not in ALLOWED_JWT_ALGORITHMS:
        raise SecurityConfigError(
            f"Unsupported JWT algorithm '{algorithm}'. "
            f"Allowed: {sorted(ALLOWED_JWT_ALGORITHMS)}."
        )
    return algorithm


def _get_jwt_secret_key() -> str:
    secret = settings.jwt_secret_key
    if not secret or len(secret.strip()) < 16:
        raise SecurityConfigError(
            "JWT_SECRET_KEY must be configured with a strong secret."
        )
    if is_production_environment(settings.app_env):
        if len(secret.strip()) < 32:
            raise SecurityConfigError(
                "JWT_SECRET_KEY must be at least 32 characters long in production."
            )
        if is_placeholder_jwt_secret(secret):
            raise SecurityConfigError(
                "Placeholder JWT_SECRET_KEY is not allowed in production."
            )
    return secret


def create_access_token(
    *,
    user_id: uuid.UUID,
    role: UserRole | str,
    expires_delta: timedelta | None = None,
) -> tuple[str, int]:
    """Create a signed JWT access token and return ``(token, expires_in_seconds)``."""
    algorithm = _get_jwt_algorithm()
    secret = _get_jwt_secret_key()

    now = datetime.now(UTC)
    lifetime = (
        expires_delta
        if expires_delta is not None
        else timedelta(minutes=settings.jwt_access_token_expire_minutes)
    )
    expires_at = now + lifetime
    role_value = role.value if isinstance(role, UserRole) else str(role)

    payload: dict[str, Any] = {
        "sub": str(user_id),
        "iat": int(now.timestamp()),
        "exp": int(expires_at.timestamp()),
        "type": ACCESS_TOKEN_TYPE,
        "role": role_value,
    }
    token = jwt.encode(payload, secret, algorithm=algorithm)
    return token, max(int(lifetime.total_seconds()), 0)


def decode_access_token(token: str) -> dict[str, Any]:
    """Decode and strictly validate a JWT access token."""
    algorithm = _get_jwt_algorithm()
    secret = _get_jwt_secret_key()

    try:
        payload = jwt.decode(
            token,
            secret,
            algorithms=[algorithm],
            options={"require": list(REQUIRED_JWT_CLAIMS)},
        )
    except jwt.PyJWTError as exc:
        raise InvalidTokenError("Invalid or expired authentication token.") from exc

    if payload.get("type") != ACCESS_TOKEN_TYPE:
        raise InvalidTokenError("Invalid token type.")

    subject = payload.get("sub")
    if not isinstance(subject, str):
        raise InvalidTokenError("Invalid token subject.")

    try:
        uuid.UUID(subject)
    except ValueError as exc:
        raise InvalidTokenError("Invalid token subject.") from exc

    return payload
