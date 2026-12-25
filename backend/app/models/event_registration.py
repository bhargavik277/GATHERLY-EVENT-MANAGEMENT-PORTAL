"""EventRegistration ORM model."""

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, Enum, ForeignKey, Index, UniqueConstraint, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column, relationship, validates

from app.db.base import Base
from app.models.enums import RegistrationStatus
from app.models.mixins import UUIDPrimaryKeyMixin, ensure_utc, utcnow

if TYPE_CHECKING:
    from app.models.event import Event
    from app.models.user import User


class EventRegistration(UUIDPrimaryKeyMixin, Base):
    """Tracks an attendee's registration for a specific event."""

    __tablename__ = "event_registrations"
    __table_args__ = (
        UniqueConstraint("event_id", "attendee_id", name="uq_event_registrations_event_attendee"),
        Index("ix_event_registrations_event_id", "event_id"),
        Index("ix_event_registrations_attendee_id", "attendee_id"),
        Index("ix_event_registrations_event_status", "event_id", "status"),
        Index("ix_event_registrations_attendee_status", "attendee_id", "status"),
    )

    event_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("events.id", ondelete="CASCADE"),
        nullable=False,
    )
    attendee_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    status: Mapped[RegistrationStatus] = mapped_column(
        Enum(
            RegistrationStatus,
            name="registration_status",
            native_enum=False,
            create_constraint=True,
            validate_strings=True,
        ),
        nullable=False,
        default=RegistrationStatus.CONFIRMED,
        server_default=RegistrationStatus.CONFIRMED.value,
    )
    registered_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utcnow,
        server_default=func.now(),
    )
    cancelled_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
        default=None,
    )

    event: Mapped["Event"] = relationship(back_populates="registrations")
    attendee: Mapped["User"] = relationship(back_populates="registrations")

    @validates("registered_at", "cancelled_at")
    def _validate_timestamps(self, _key: str, value: datetime | None) -> datetime | None:
        return ensure_utc(value)

    def __repr__(self) -> str:
        return (
            f"<EventRegistration id={self.id} event_id={self.event_id} "
            f"attendee_id={self.attendee_id} status={self.status.value}>"
        )
