"""Business logic for event category management."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.event_category import EventCategory
from app.models.event_category_link import EventCategoryLink
from app.schemas.category import CategoryCreateRequest, CategoryUpdateRequest
from app.services.exceptions import ConflictError, NotFoundError


def list_categories(db: Session) -> list[EventCategory]:
    """Return all event categories sorted alphabetically."""
    return list(db.execute(select(EventCategory).order_by(EventCategory.name)).scalars().all())


def create_category(db: Session, payload: CategoryCreateRequest) -> EventCategory:
    """Create a normalized event category, rejecting duplicates."""
    category = EventCategory(name=payload.name, description=payload.description)
    db.add(category)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("A category with this name already exists.") from exc
    db.refresh(category)
    return category


def update_category(
    db: Session,
    category_id: uuid.UUID,
    payload: CategoryUpdateRequest,
) -> EventCategory:
    """Partially update an existing event category."""
    category = db.execute(
        select(EventCategory).where(EventCategory.id == category_id)
    ).scalar_one_or_none()
    if category is None:
        raise NotFoundError("Category not found.")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(category, field, value)

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("A category with this name already exists.") from exc
    db.refresh(category)
    return category


def delete_category(db: Session, category_id: uuid.UUID) -> None:
    """Delete a category only if no events are currently assigned to it."""
    category = db.execute(
        select(EventCategory).where(EventCategory.id == category_id)
    ).scalar_one_or_none()
    if category is None:
        raise NotFoundError("Category not found.")

    link_count = db.execute(
        select(func.count(EventCategoryLink.id)).where(
            EventCategoryLink.category_id == category_id
        )
    ).scalar_one()
    if link_count > 0:
        raise ConflictError(
            "Cannot delete category while it is assigned to one or more events."
        )

    db.delete(category)
    db.commit()
