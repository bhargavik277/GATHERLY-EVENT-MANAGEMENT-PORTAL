"""EventImage ORM model storing URL references only (no binary blobs)."""

import uuid
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, ForeignKey, Index, Integer, String, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship, validates

from app.db.base import Base
from app.models.mixins import CreatedAtMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.event import Event


class EventImage(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """External/storage URL reference for an event image and its display metadata."""

    __tablename__ = "event_images"
    __table_args__ = (
        CheckConstraint("display_order >= 0", name="display_order_non_negative"),
        UniqueConstraint("event_id", "display_order", name="uq_event_images_event_display_order"),
        Index("ix_event_images_event_id", "event_id"),
    )

    event_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("events.id", ondelete="CASCADE"),
        nullable=False,
    )
    image_url: Mapped[str] = mapped_column(String(2048), nullable=False)
    alt_text: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
        default="",
        server_default="",
    )
    display_order: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default="0",
    )

    event: Mapped["Event"] = relationship(back_populates="images")

    @validates("image_url", "alt_text")
    def _validate_strings(self, _key: str, value: str) -> str:
        return value.strip()

    def __repr__(self) -> str:
        return f"<EventImage id={self.id} event_id={self.event_id} order={self.display_order}>"
