"""Pydantic schemas for Stage 11 admin console endpoints."""

from pydantic import BaseModel, ConfigDict, model_validator

from app.models.enums import UserRole
from app.schemas.auth import UserResponse


class AdminDashboardResponse(BaseModel):
    """Aggregate platform-wide metrics computed directly in PostgreSQL/SQL."""

    total_users: int
    active_users: int
    inactive_users: int
    total_events: int
    draft_events: int
    published_events: int
    cancelled_events: int
    completed_events: int
    total_confirmed_registrations: int
    upcoming_published_events: int


class AdminUserUpdateRequest(BaseModel):
    """Admin-only partial update for user activation state or role."""

    model_config = ConfigDict(extra="forbid")

    is_active: bool | None = None
    role: UserRole | None = None

    @model_validator(mode="after")
    def _require_at_least_one_field(self) -> "AdminUserUpdateRequest":
        if self.is_active is None and self.role is None:
            raise ValueError("Provide at least one of is_active or role.")
        return self


class PaginatedUsersResponse(BaseModel):
    """Paginated listing envelope for safe admin user records."""

    items: list[UserResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
