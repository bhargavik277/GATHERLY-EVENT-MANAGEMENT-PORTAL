"""Business logic for event image URL management (no binary uploads)."""

import uuid

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.event import Event
from app.models.event_image import EventImage
from app.models.user import User
from app.schemas.event import EventImageCreateRequest, EventImageUpdateRequest
from app.services.event_service import ensure_can_manage_event
from app.services.exceptions import ConflictError, NotFoundError


def _get_managed_event(db: Session, event_id: uuid.UUID, current_user: User) -> Event:
    event = db.execute(select(Event).where(Event.id == event_id)).scalar_one_or_none()
    if event is None:
        raise NotFoundError("Event not found.")
    ensure_can_manage_event(event, current_user)
    return event


def add_event_image(
    db: Session,
    event_id: uuid.UUID,
    current_user: User,
    payload: EventImageCreateRequest,
) -> EventImage:
    """Attach an image URL to an event at a unique display position."""
    _get_managed_event(db, event_id, current_user)

    image = EventImage(
        event_id=event_id,
        image_url=payload.image_url,
        alt_text=payload.alt_text,
        display_order=payload.display_order,
    )
    db.add(image)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError(
            "An image already exists at this display_order for the event."
        ) from exc
    db.refresh(image)
    return image


def update_event_image(
    db: Session,
    event_id: uuid.UUID,
    image_id: uuid.UUID,
    current_user: User,
    payload: EventImageUpdateRequest,
) -> EventImage:
    """Update alt text and/or display order for an event image."""
    _get_managed_event(db, event_id, current_user)

    image = db.execute(
        select(EventImage).where(EventImage.id == image_id, EventImage.event_id == event_id)
    ).scalar_one_or_none()
    if image is None:
        raise NotFoundError("Event image not found.")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        if value is not None:
            setattr(image, field, value)

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError(
            "An image already exists at this display_order for the event."
        ) from exc
    db.refresh(image)
    return image


def delete_event_image(
    db: Session,
    event_id: uuid.UUID,
    image_id: uuid.UUID,
    current_user: User,
) -> None:
    """Remove an image reference from an event."""
    _get_managed_event(db, event_id, current_user)

    image = db.execute(
        select(EventImage).where(EventImage.id == image_id, EventImage.event_id == event_id)
    ).scalar_one_or_none()
    if image is None:
        raise NotFoundError("Event image not found.")

    db.delete(image)
    db.commit()
