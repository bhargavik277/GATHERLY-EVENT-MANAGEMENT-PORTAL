"""Reusable ORM mixins, UUID/timestamp helpers, and normalization functions."""

import re
import uuid
from datetime import UTC, datetime

from sqlalchemy import DateTime, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

_WHITESPACE_RE = re.compile(r"\s+")
_SLUG_INVALID_RE = re.compile(r"[^a-z0-9-]+")
_SLUG_MULTI_DASH_RE = re.compile(r"-{2,}")


def utcnow() -> datetime:
    """Return the current timezone-aware UTC datetime."""
    return datetime.now(UTC)


def ensure_utc(value: datetime | None) -> datetime | None:
    """Normalize a datetime value to timezone-aware UTC.

    Naive datetimes are assumed to represent UTC; aware datetimes are converted
    to UTC.
    """
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


def normalize_email(email: str) -> str:
    """Trim whitespace and lowercase an email address for consistent uniqueness."""
    return email.strip().lower()


def normalize_category_name(name: str) -> str:
    """Collapse whitespace, trim, and lowercase a category name."""
    collapsed = _WHITESPACE_RE.sub(" ", name.strip())
    return collapsed.lower()


def normalize_slug(slug: str) -> str:
    """Normalize an event slug to lowercase kebab-case."""
    lowered = slug.strip().lower().replace("_", "-").replace(" ", "-")
    cleaned = _SLUG_INVALID_RE.sub("-", lowered)
    return _SLUG_MULTI_DASH_RE.sub("-", cleaned).strip("-")


class UUIDPrimaryKeyMixin:
    """Provides a UUID v4 primary key compatible with PostgreSQL and SQLite."""

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )


class CreatedAtMixin:
    """Provides a timezone-aware creation timestamp."""

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utcnow,
        server_default=func.now(),
    )


class TimestampMixin(CreatedAtMixin):
    """Provides timezone-aware creation and update timestamps."""

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utcnow,
        onupdate=utcnow,
        server_default=func.now(),
    )
