"""Event ORM model."""

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship, validates

from app.db.base import Base
from app.models.enums import EventStatus
from app.models.mixins import (
    TimestampMixin,
    UUIDPrimaryKeyMixin,
    ensure_utc,
    normalize_slug,
)

if TYPE_CHECKING:
    from app.models.event_category_link import EventCategoryLink
    from app.models.event_image import EventImage
    from app.models.event_registration import EventRegistration
    from app.models.user import User


class Event(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Core event entity published and managed by an organizer."""

    __tablename__ = "events"
    __table_args__ = (
        UniqueConstraint("slug", name="uq_events_slug"),
        CheckConstraint("total_capacity > 0", name="total_capacity_positive"),
        CheckConstraint("end_datetime > start_datetime", name="end_after_start"),
        CheckConstraint(
            "registration_deadline <= start_datetime",
            name="deadline_not_after_start",
        ),
        Index("ix_events_organizer_id", "organizer_id"),
        Index("ix_events_status", "status"),
        Index("ix_events_city", "city"),
        Index("ix_events_start_datetime", "start_datetime"),
        Index("ix_events_status_start_datetime", "status", "start_datetime"),
        Index("ix_events_city_status_start", "city", "status", "start_datetime"),
    )

    organizer_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    slug: Mapped[str] = mapped_column(String(220), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    venue: Mapped[str] = mapped_column(String(200), nullable=False)
    city: Mapped[str] = mapped_column(String(120), nullable=False)
    start_datetime: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    end_datetime: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    registration_deadline: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    total_capacity: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[EventStatus] = mapped_column(
        Enum(
            EventStatus,
            name="event_status",
            native_enum=False,
            create_constraint=True,
            validate_strings=True,
        ),
        nullable=False,
        default=EventStatus.DRAFT,
        server_default=EventStatus.DRAFT.value,
    )

    organizer: Mapped["User"] = relationship(back_populates="organized_events")
    registrations: Mapped[list["EventRegistration"]] = relationship(
        back_populates="event",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    images: Mapped[list["EventImage"]] = relationship(
        back_populates="event",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="EventImage.display_order",
    )
    category_links: Mapped[list["EventCategoryLink"]] = relationship(
        back_populates="event",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    @validates("slug")
    def _validate_slug(self, _key: str, value: str) -> str:
        return normalize_slug(value)

    @validates("start_datetime", "end_datetime", "registration_deadline")
    def _validate_datetimes(self, _key: str, value: datetime) -> datetime:
        normalized = ensure_utc(value)
        assert normalized is not None
        return normalized

    @validates("title", "venue", "city")
    def _validate_text_fields(self, _key: str, value: str) -> str:
        return value.strip()

    def __repr__(self) -> str:
        return f"<Event id={self.id} slug={self.slug!r} status={self.status.value}>"
