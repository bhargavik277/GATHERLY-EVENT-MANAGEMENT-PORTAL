"""Domain enumerations shared by Gatherly ORM models."""

from enum import StrEnum


class UserRole(StrEnum):
    """Authorization role assigned to a platform user."""

    ADMIN = "ADMIN"
    ORGANIZER = "ORGANIZER"
    ATTENDEE = "ATTENDEE"


class EventStatus(StrEnum):
    """Lifecycle state of an event."""

    DRAFT = "DRAFT"
    PUBLISHED = "PUBLISHED"
    CANCELLED = "CANCELLED"
    COMPLETED = "COMPLETED"


class RegistrationStatus(StrEnum):
    """Lifecycle state of an attendee's event registration."""

    CONFIRMED = "CONFIRMED"
    CANCELLED = "CANCELLED"
