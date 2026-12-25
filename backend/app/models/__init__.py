"""SQLAlchemy ORM models package.

Importing this package registers all Gatherly models with Base.metadata so
Alembic autogenerate can discover every table, constraint, and index.
"""

from app.models.enums import EventStatus, RegistrationStatus, UserRole
from app.models.event import Event
from app.models.event_category import EventCategory
from app.models.event_category_link import EventCategoryLink
from app.models.event_image import EventImage
from app.models.event_registration import EventRegistration
from app.models.user import User

__all__ = [
    "Event",
    "EventCategory",
    "EventCategoryLink",
    "EventImage",
    "EventRegistration",
    "EventStatus",
    "RegistrationStatus",
    "User",
    "UserRole",
]
