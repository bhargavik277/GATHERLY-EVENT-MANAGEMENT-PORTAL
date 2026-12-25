"""Pydantic schemas for events, lifecycle responses, and event images."""

import uuid
from datetime import datetime
from typing import Literal
from urllib.parse import urlparse

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.enums import EventStatus
from app.models.mixins import ensure_utc, normalize_slug
from app.schemas.category import CategoryResponse


def _validate_http_url(value: str) -> str:
    cleaned = value.strip()
    parsed = urlparse(cleaned)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ValueError("Image URL must be a valid http or https URL.")
    if len(cleaned) > 2048:
        raise ValueError("Image URL exceeds maximum length of 2048 characters.")
    return cleaned


class EventImageCreateRequest(BaseModel):
    """Request payload to attach an external image URL to an event."""

    model_config = ConfigDict(extra="forbid")

    image_url: str = Field(..., examples=["https://cdn.example.com/events/cover.jpg"])
    alt_text: str = Field(..., min_length=2, max_length=255, examples=["Main stage keynote"])
    display_order: int = Field(default=0, ge=0, examples=[0])

    @field_validator("image_url")
    @classmethod
    def _clean_url(cls, value: str) -> str:
        return _validate_http_url(value)

    @field_validator("alt_text")
    @classmethod
    def _clean_alt(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Alternative text must be at least 2 characters long.")
        return cleaned


class EventImageUpdateRequest(BaseModel):
    """Request payload for partial updates to an event image."""

    model_config = ConfigDict(extra="forbid")

    alt_text: str | None = Field(default=None, min_length=2, max_length=255)
    display_order: int | None = Field(default=None, ge=0)

    @field_validator("alt_text")
    @classmethod
    def _clean_alt(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Alternative text must be at least 2 characters long.")
        return cleaned


class EventImageResponse(BaseModel):
    """Public representation of an event image."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    event_id: uuid.UUID
    image_url: str
    alt_text: str
    display_order: int
    created_at: datetime


class OrganizerSummary(BaseModel):
    """Safe public summary of an event's organizer (no email or private fields)."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str


class EventCreateRequest(BaseModel):
    """Request payload to create a new DRAFT event."""

    model_config = ConfigDict(extra="forbid")

    title: str = Field(..., min_length=3, max_length=200)
    slug: str | None = Field(default=None, min_length=3, max_length=220)
    description: str = Field(..., min_length=10, max_length=10000)
    venue: str = Field(..., min_length=2, max_length=200)
    city: str = Field(..., min_length=2, max_length=120)
    start_datetime: datetime
    end_datetime: datetime
    registration_deadline: datetime
    total_capacity: int = Field(..., gt=0, le=1_000_000)
    category_ids: list[uuid.UUID] = Field(default_factory=list)
    organizer_id: uuid.UUID | None = None

    @field_validator("title", "description", "venue", "city")
    @classmethod
    def _strip_required_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned

    @field_validator("slug")
    @classmethod
    def _clean_slug(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = normalize_slug(value)
        if len(cleaned) < 3:
            raise ValueError("Slug must contain at least 3 valid characters.")
        return cleaned

    @field_validator("start_datetime", "end_datetime", "registration_deadline")
    @classmethod
    def _normalize_dt(cls, value: datetime) -> datetime:
        normalized = ensure_utc(value)
        assert normalized is not None
        return normalized

    @model_validator(mode="after")
    def _validate_date_ranges(self) -> "EventCreateRequest":
        if self.end_datetime <= self.start_datetime:
            raise ValueError("end_datetime must be after start_datetime.")
        if self.registration_deadline > self.start_datetime:
            raise ValueError("registration_deadline must not be after start_datetime.")
        return self


class EventUpdateRequest(BaseModel):
    """Request payload for partial event updates."""

    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=3, max_length=200)
    slug: str | None = Field(default=None, min_length=3, max_length=220)
    description: str | None = Field(default=None, min_length=10, max_length=10000)
    venue: str | None = Field(default=None, min_length=2, max_length=200)
    city: str | None = Field(default=None, min_length=2, max_length=120)
    start_datetime: datetime | None = None
    end_datetime: datetime | None = None
    registration_deadline: datetime | None = None
    total_capacity: int | None = Field(default=None, gt=0, le=1_000_000)
    category_ids: list[uuid.UUID] | None = None

    @field_validator("title", "description", "venue", "city")
    @classmethod
    def _strip_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned

    @field_validator("slug")
    @classmethod
    def _clean_slug(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = normalize_slug(value)
        if len(cleaned) < 3:
            raise ValueError("Slug must contain at least 3 valid characters.")
        return cleaned

    @field_validator("start_datetime", "end_datetime", "registration_deadline")
    @classmethod
    def _normalize_dt(cls, value: datetime | None) -> datetime | None:
        return ensure_utc(value)


class EventSummaryResponse(BaseModel):
    """Public summary representation returned in paginated event listings."""

    id: uuid.UUID
    title: str
    slug: str
    short_description: str
    venue: str
    city: str
    start_datetime: datetime
    end_datetime: datetime
    registration_deadline: datetime
    total_capacity: int
    confirmed_registrations: int
    remaining_capacity: int
    status: EventStatus
    organizer: OrganizerSummary
    categories: list[CategoryResponse]
    images: list[EventImageResponse]
    primary_image_url: str | None


class EventDetailResponse(EventSummaryResponse):
    """Detailed representation of an event."""

    description: str
    created_at: datetime
    updated_at: datetime


class PaginatedEventsResponse(BaseModel):
    """Paginated listing envelope for events."""

    items: list[EventSummaryResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class EventPerformanceSummary(BaseModel):
    """Aggregated registration and capacity performance for one event."""

    id: uuid.UUID
    title: str
    status: EventStatus
    start_datetime: datetime
    end_datetime: datetime
    total_capacity: int
    confirmed_registrations: int
    cancelled_registrations: int
    remaining_capacity: int
    utilization_percent: float
    is_upcoming: bool


class EventManagementAnalyticsResponse(BaseModel):
    """Scoped event and registration aggregates for organizer/admin dashboards."""

    scope: Literal["ADMIN", "ORGANIZER"]
    total_events: int
    draft_events: int
    published_events: int
    cancelled_events: int
    completed_events: int
    upcoming_published_events: int
    total_confirmed_registrations: int
    total_cancelled_registrations: int
    published_capacity: int
    published_confirmed_registrations: int
    published_utilization_percent: float
    upcoming_published_capacity: int
    available_seats: int
    event_performance: list[EventPerformanceSummary]
