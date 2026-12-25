"""Pydantic schemas for event registrations, rosters, and availability."""

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.enums import EventStatus, RegistrationStatus


class RegistrationCreateRequest(BaseModel):
    """Attendee request to register for a published event.

    Extra fields (such as ``attendee_id`` or ``status``) are forbidden.
    """

    model_config = ConfigDict(extra="forbid")

    event_id: uuid.UUID


class AttendeeSummary(BaseModel):
    """Safe summary of an attendee shown in organizer/admin rosters."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str


class EventBriefSummary(BaseModel):
    """Compact event summary attached to attendee registration responses."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    slug: str
    venue: str
    city: str
    start_datetime: datetime
    end_datetime: datetime
    registration_deadline: datetime
    status: EventStatus


class RegistrationResponse(BaseModel):
    """Safe registration record returned after registration or cancellation."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    event_id: uuid.UUID
    attendee_id: uuid.UUID
    status: RegistrationStatus
    registered_at: datetime
    cancelled_at: datetime | None


class RegistrationDetailResponse(RegistrationResponse):
    """Detailed registration view with safe attendee and event summaries."""

    attendee: AttendeeSummary
    event: EventBriefSummary


class PaginatedRegistrationsResponse(BaseModel):
    """Paginated listing envelope for registration views and event rosters."""

    items: list[RegistrationDetailResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class EventAvailabilityResponse(BaseModel):
    """Public capacity and availability summary without attendee data."""

    event_id: uuid.UUID
    total_capacity: int
    confirmed_registrations: int
    remaining_capacity: int
    is_available: bool
    availability_status: str
