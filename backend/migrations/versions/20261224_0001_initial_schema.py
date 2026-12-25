"""Initial Gatherly database schema.

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-24 21:15:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0001_initial_schema"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("full_name", sa.String(length=150), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column(
            "role",
            sa.Enum(
                "ADMIN",
                "ORGANIZER",
                "ATTENDEE",
                name="user_role",
                native_enum=False,
                create_constraint=True,
            ),
            server_default="ATTENDEE",
            nullable=False,
        ),
        sa.Column(
            "is_active",
            sa.Boolean(),
            server_default=sa.text("true"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name="pk_users"),
        sa.UniqueConstraint("email", name="uq_users_email"),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=False)
    op.create_index("ix_users_role", "users", ["role"], unique=False)

    op.create_table(
        "event_categories",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("name", sa.String(length=80), nullable=False),
        sa.Column("description", sa.String(length=500), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "length(trim(name)) > 0",
            name="name_not_empty",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_event_categories"),
        sa.UniqueConstraint("name", name="uq_event_categories_name"),
    )
    op.create_index("ix_event_categories_name", "event_categories", ["name"], unique=False)

    op.create_table(
        "events",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("organizer_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("slug", sa.String(length=220), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("venue", sa.String(length=200), nullable=False),
        sa.Column("city", sa.String(length=120), nullable=False),
        sa.Column("start_datetime", sa.DateTime(timezone=True), nullable=False),
        sa.Column("end_datetime", sa.DateTime(timezone=True), nullable=False),
        sa.Column("registration_deadline", sa.DateTime(timezone=True), nullable=False),
        sa.Column("total_capacity", sa.Integer(), nullable=False),
        sa.Column(
            "status",
            sa.Enum(
                "DRAFT",
                "PUBLISHED",
                "CANCELLED",
                "COMPLETED",
                name="event_status",
                native_enum=False,
                create_constraint=True,
            ),
            server_default="DRAFT",
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("total_capacity > 0", name="total_capacity_positive"),
        sa.CheckConstraint("end_datetime > start_datetime", name="end_after_start"),
        sa.CheckConstraint(
            "registration_deadline <= start_datetime",
            name="deadline_not_after_start",
        ),
        sa.ForeignKeyConstraint(
            ["organizer_id"],
            ["users.id"],
            name="fk_events_organizer_id_users",
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_events"),
        sa.UniqueConstraint("slug", name="uq_events_slug"),
    )
    op.create_index("ix_events_organizer_id", "events", ["organizer_id"], unique=False)
    op.create_index("ix_events_status", "events", ["status"], unique=False)
    op.create_index("ix_events_city", "events", ["city"], unique=False)
    op.create_index("ix_events_start_datetime", "events", ["start_datetime"], unique=False)
    op.create_index(
        "ix_events_status_start_datetime",
        "events",
        ["status", "start_datetime"],
        unique=False,
    )
    op.create_index(
        "ix_events_city_status_start",
        "events",
        ["city", "status", "start_datetime"],
        unique=False,
    )

    op.create_table(
        "event_category_links",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("event_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("category_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["category_id"],
            ["event_categories.id"],
            name="fk_event_category_links_category_id_event_categories",
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["event_id"],
            ["events.id"],
            name="fk_event_category_links_event_id_events",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_event_category_links"),
        sa.UniqueConstraint(
            "event_id",
            "category_id",
            name="uq_event_category_links_event_category",
        ),
    )
    op.create_index(
        "ix_event_category_links_event_id",
        "event_category_links",
        ["event_id"],
        unique=False,
    )
    op.create_index(
        "ix_event_category_links_category_id",
        "event_category_links",
        ["category_id"],
        unique=False,
    )

    op.create_table(
        "event_registrations",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("event_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("attendee_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column(
            "status",
            sa.Enum(
                "CONFIRMED",
                "CANCELLED",
                name="registration_status",
                native_enum=False,
                create_constraint=True,
            ),
            server_default="CONFIRMED",
            nullable=False,
        ),
        sa.Column(
            "registered_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["attendee_id"],
            ["users.id"],
            name="fk_event_registrations_attendee_id_users",
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["event_id"],
            ["events.id"],
            name="fk_event_registrations_event_id_events",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_event_registrations"),
        sa.UniqueConstraint(
            "event_id",
            "attendee_id",
            name="uq_event_registrations_event_attendee",
        ),
    )
    op.create_index(
        "ix_event_registrations_event_id",
        "event_registrations",
        ["event_id"],
        unique=False,
    )
    op.create_index(
        "ix_event_registrations_attendee_id",
        "event_registrations",
        ["attendee_id"],
        unique=False,
    )
    op.create_index(
        "ix_event_registrations_event_status",
        "event_registrations",
        ["event_id", "status"],
        unique=False,
    )
    op.create_index(
        "ix_event_registrations_attendee_status",
        "event_registrations",
        ["attendee_id", "status"],
        unique=False,
    )

    op.create_table(
        "event_images",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("event_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("image_url", sa.String(length=2048), nullable=False),
        sa.Column("alt_text", sa.String(length=255), server_default="", nullable=False),
        sa.Column("display_order", sa.Integer(), server_default="0", nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "display_order >= 0",
            name="display_order_non_negative",
        ),
        sa.ForeignKeyConstraint(
            ["event_id"],
            ["events.id"],
            name="fk_event_images_event_id_events",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_event_images"),
        sa.UniqueConstraint(
            "event_id",
            "display_order",
            name="uq_event_images_event_display_order",
        ),
    )
    op.create_index("ix_event_images_event_id", "event_images", ["event_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_event_images_event_id", table_name="event_images")
    op.drop_table("event_images")

    op.drop_index("ix_event_registrations_attendee_status", table_name="event_registrations")
    op.drop_index("ix_event_registrations_event_status", table_name="event_registrations")
    op.drop_index("ix_event_registrations_attendee_id", table_name="event_registrations")
    op.drop_index("ix_event_registrations_event_id", table_name="event_registrations")
    op.drop_table("event_registrations")

    op.drop_index("ix_event_category_links_category_id", table_name="event_category_links")
    op.drop_index("ix_event_category_links_event_id", table_name="event_category_links")
    op.drop_table("event_category_links")

    op.drop_index("ix_events_city_status_start", table_name="events")
    op.drop_index("ix_events_status_start_datetime", table_name="events")
    op.drop_index("ix_events_start_datetime", table_name="events")
    op.drop_index("ix_events_city", table_name="events")
    op.drop_index("ix_events_status", table_name="events")
    op.drop_index("ix_events_organizer_id", table_name="events")
    op.drop_table("events")

    op.drop_index("ix_event_categories_name", table_name="event_categories")
    op.drop_table("event_categories")

    op.drop_index("ix_users_role", table_name="users")
    op.drop_index("ix_users_email", table_name="users")
    op.drop_table("users")
