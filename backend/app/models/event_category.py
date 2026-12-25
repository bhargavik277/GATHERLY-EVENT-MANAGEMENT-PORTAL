"""EventCategory ORM model."""

from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, Index, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship, validates

from app.db.base import Base
from app.models.mixins import CreatedAtMixin, UUIDPrimaryKeyMixin, normalize_category_name

if TYPE_CHECKING:
    from app.models.event_category_link import EventCategoryLink


class EventCategory(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """Normalized category used to classify and discover events."""

    __tablename__ = "event_categories"
    __table_args__ = (
        UniqueConstraint("name", name="uq_event_categories_name"),
        CheckConstraint("length(trim(name)) > 0", name="name_not_empty"),
        Index("ix_event_categories_name", "name"),
    )

    name: Mapped[str] = mapped_column(String(80), nullable=False)
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)

    event_links: Mapped[list["EventCategoryLink"]] = relationship(
        back_populates="category",
        cascade="save-update, merge",
        passive_deletes=True,
    )

    @validates("name")
    def _validate_name(self, _key: str, value: str) -> str:
        return normalize_category_name(value)

    def __repr__(self) -> str:
        return f"<EventCategory id={self.id} name={self.name!r}>"
