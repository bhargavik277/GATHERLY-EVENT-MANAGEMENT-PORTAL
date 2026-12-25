"""Add cancelled_at timestamp to event_registrations.

Revision ID: 0002_add_reg_cancelled_at
Revises: 0001_initial_schema
Create Date: 2026-12-25 11:42:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002_add_reg_cancelled_at"
down_revision: str | None = "0001_initial_schema"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "event_registrations",
        sa.Column("cancelled_at", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("event_registrations", "cancelled_at")
