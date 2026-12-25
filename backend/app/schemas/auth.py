"""Pydantic schemas for authentication requests and safe user responses."""

import re
import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import UserRole
from app.models.mixins import normalize_email

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _validate_email_format(value: str) -> str:
    normalized = normalize_email(value)
    if not normalized or len(normalized) > 320 or not _EMAIL_RE.match(normalized):
        raise ValueError("Please provide a valid email address.")
    return normalized


class RegisterRequest(BaseModel):
    """Public attendee registration payload.

    Extra fields (including ``role``) are forbidden to prevent privilege escalation.
    """

    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(..., min_length=2, max_length=150, examples=["Jordan Lee"])
    email: str = Field(..., min_length=5, max_length=320, examples=["jordan@example.com"])
    password: str = Field(..., min_length=8, max_length=128, examples=["StrongPass123!"])

    @field_validator("full_name")
    @classmethod
    def _clean_full_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters long.")
        return cleaned

    @field_validator("email")
    @classmethod
    def _clean_email(cls, value: str) -> str:
        return _validate_email_format(value)


class LoginRequest(BaseModel):
    """User login payload."""

    model_config = ConfigDict(extra="forbid")

    email: str = Field(..., min_length=5, max_length=320, examples=["jordan@example.com"])
    password: str = Field(..., min_length=1, max_length=128, examples=["StrongPass123!"])

    @field_validator("email")
    @classmethod
    def _clean_email(cls, value: str) -> str:
        return _validate_email_format(value)


class UserResponse(BaseModel):
    """Safe user profile returned by authentication endpoints (no password hash)."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    email: str
    role: UserRole
    is_active: bool
    created_at: datetime
    updated_at: datetime


class AuthTokenResponse(BaseModel):
    """Access token and safe user payload returned on register and login."""

    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserResponse


class ErrorDetailResponse(BaseModel):
    """Standard error response schema for OpenAPI documentation."""

    detail: str
