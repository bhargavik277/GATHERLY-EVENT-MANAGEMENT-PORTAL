"""EventCategoryLink ORM model associating events with categories."""

import uuid
from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, Index, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.mixins import CreatedAtMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.event import Event
    from app.models.event_category import EventCategory


class EventCategoryLink(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """Join entity linking an Event to one or more normalized EventCategory records."""

    __tablename__ = "event_category_links"
    __table_args__ = (
        UniqueConstraint("event_id", "category_id", name="uq_event_category_links_event_category"),
        Index("ix_event_category_links_event_id", "event_id"),
        Index("ix_event_category_links_category_id", "category_id"),
    )

    event_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("events.id", ondelete="CASCADE"),
        nullable=False,
    )
    category_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("event_categories.id", ondelete="RESTRICT"),
        nullable=False,
    )

    event: Mapped["Event"] = relationship(back_populates="category_links")
    category: Mapped["EventCategory"] = relationship(back_populates="event_links")

    def __repr__(self) -> str:
        return f"<EventCategoryLink event_id={self.event_id} category_id={self.category_id}>"
