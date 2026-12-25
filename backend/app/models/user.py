"""User ORM model."""

from typing import TYPE_CHECKING

from sqlalchemy import Boolean, Enum, Index, String, UniqueConstraint, true
from sqlalchemy.orm import Mapped, mapped_column, relationship, validates

from app.db.base import Base
from app.models.enums import UserRole
from app.models.mixins import TimestampMixin, UUIDPrimaryKeyMixin, normalize_email

if TYPE_CHECKING:
    from app.models.event import Event
    from app.models.event_registration import EventRegistration


class User(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Registered platform user (admin, organizer, or attendee)."""

    __tablename__ = "users"
    __table_args__ = (
        UniqueConstraint("email", name="uq_users_email"),
        Index("ix_users_email", "email"),
        Index("ix_users_role", "role"),
    )

    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    email: Mapped[str] = mapped_column(String(320), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(
        Enum(
            UserRole,
            name="user_role",
            native_enum=False,
            create_constraint=True,
            validate_strings=True,
        ),
        nullable=False,
        default=UserRole.ATTENDEE,
        server_default=UserRole.ATTENDEE.value,
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
        server_default=true(),
    )

    organized_events: Mapped[list["Event"]] = relationship(
        back_populates="organizer",
        cascade="save-update, merge",
        passive_deletes=True,
    )
    registrations: Mapped[list["EventRegistration"]] = relationship(
        back_populates="attendee",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    @validates("email")
    def _validate_email(self, _key: str, value: str) -> str:
        return normalize_email(value)

    @validates("full_name")
    def _validate_full_name(self, _key: str, value: str) -> str:
        return value.strip()

    def __repr__(self) -> str:
        return f"<User id={self.id} role={self.role.value}>"
