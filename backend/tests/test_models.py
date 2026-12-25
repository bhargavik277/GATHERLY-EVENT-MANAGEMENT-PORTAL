"""Tests for Gatherly SQLAlchemy models, constraints, and DB isolation guards."""

from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.base import Base
from app.db.session import (
    UnsafeDatabaseError,
    validate_demo_database_url,
    validate_development_database_url,
    validate_test_database_url,
)
from app.models import (
    Event,
    EventCategory,
    EventCategoryLink,
    EventImage,
    EventRegistration,
    EventStatus,
    RegistrationStatus,
    User,
    UserRole,
)


def _make_user(
    *,
    full_name: str = "Jordan Lee",
    email: str = "jordan@example.com",
    role: UserRole = UserRole.ATTENDEE,
) -> User:
    return User(
        full_name=full_name,
        email=email,
        password_hash="argon2id$placeholder-hash-value",
        role=role,
    )


def _make_event(
    organizer: User,
    *,
    title: str = "Gatherly Launch Summit",
    slug: str = "gatherly-launch-summit",
    total_capacity: int = 100,
    start_offset_days: int = 10,
    duration_hours: int = 4,
    deadline_offset_hours: int = -24,
) -> Event:
    start = datetime.now(UTC) + timedelta(days=start_offset_days)
    end = start + timedelta(hours=duration_hours)
    deadline = start + timedelta(hours=deadline_offset_hours)
    return Event(
        organizer_id=organizer.id,
        title=title,
        slug=slug,
        description="Annual event management gathering.",
        venue="Central Hall",
        city="Seattle",
        start_datetime=start,
        end_datetime=end,
        registration_deadline=deadline,
        total_capacity=total_capacity,
        status=EventStatus.PUBLISHED,
    )


def test_all_six_tables_registered_in_metadata() -> None:
    expected = {
        "users",
        "events",
        "event_categories",
        "event_category_links",
        "event_registrations",
        "event_images",
    }
    assert expected.issubset(set(Base.metadata.tables.keys()))


def test_user_creation_and_email_normalization(db_session: Session) -> None:
    user = _make_user(
        full_name="  Alex Rivera  ",
        email="  Alex.Rivera@Example.COM ",
        role=UserRole.ORGANIZER,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)

    assert user.id is not None
    assert user.full_name == "Alex Rivera"
    assert user.email == "alex.rivera@example.com"
    assert user.role == UserRole.ORGANIZER
    assert user.is_active is True
    assert user.created_at is not None
    assert user.updated_at is not None


def test_user_email_uniqueness_enforced(db_session: Session) -> None:
    db_session.add(_make_user(email="duplicate@example.com"))
    db_session.commit()

    db_session.add(_make_user(email="  DUPLICATE@EXAMPLE.COM "))
    with pytest.raises(IntegrityError):
        db_session.commit()


def test_normalized_category_uniqueness(db_session: Session) -> None:
    category = EventCategory(name="  Tech   Workshops  ", description="Hands-on sessions.")
    db_session.add(category)
    db_session.commit()
    assert category.name == "tech workshops"

    db_session.add(EventCategory(name="tech workshops"))
    with pytest.raises(IntegrityError):
        db_session.commit()


def test_event_creation_slug_normalization_and_uniqueness(db_session: Session) -> None:
    organizer = _make_user(email="org@example.com", role=UserRole.ORGANIZER)
    db_session.add(organizer)
    db_session.commit()

    event = _make_event(organizer, slug="  Product_Launch  2027!! ")
    db_session.add(event)
    db_session.commit()
    assert event.slug == "product-launch-2027"

    duplicate = _make_event(organizer, title="Another Title", slug="product-launch-2027")
    db_session.add(duplicate)
    with pytest.raises(IntegrityError):
        db_session.commit()


def test_invalid_event_capacity_rejected(db_session: Session) -> None:
    organizer = _make_user(email="cap@example.com", role=UserRole.ORGANIZER)
    db_session.add(organizer)
    db_session.commit()

    event = _make_event(organizer, slug="zero-capacity-event", total_capacity=0)
    db_session.add(event)
    with pytest.raises(IntegrityError):
        db_session.commit()


def test_invalid_event_date_range_rejected(db_session: Session) -> None:
    organizer = _make_user(email="dates@example.com", role=UserRole.ORGANIZER)
    db_session.add(organizer)
    db_session.commit()

    bad_end = _make_event(organizer, slug="bad-end-event", duration_hours=-2)
    db_session.add(bad_end)
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()

    bad_deadline = _make_event(organizer, slug="bad-deadline-event", deadline_offset_hours=2)
    db_session.add(bad_deadline)
    with pytest.raises(IntegrityError):
        db_session.commit()


def test_duplicate_registration_prevented_and_status_values(db_session: Session) -> None:
    organizer = _make_user(email="host@example.com", role=UserRole.ORGANIZER)
    attendee = _make_user(email="guest@example.com", role=UserRole.ATTENDEE)
    db_session.add_all([organizer, attendee])
    db_session.commit()

    event = _make_event(organizer, slug="reg-test-event")
    db_session.add(event)
    db_session.commit()

    reg = EventRegistration(
        event_id=event.id,
        attendee_id=attendee.id,
        status=RegistrationStatus.CONFIRMED,
    )
    db_session.add(reg)
    db_session.commit()

    assert reg.status == RegistrationStatus.CONFIRMED
    reg.status = RegistrationStatus.CANCELLED
    db_session.commit()
    assert reg.status == RegistrationStatus.CANCELLED

    duplicate_reg = EventRegistration(
        event_id=event.id,
        attendee_id=attendee.id,
        status=RegistrationStatus.CONFIRMED,
    )
    db_session.add(duplicate_reg)
    with pytest.raises(IntegrityError):
        db_session.commit()


def test_foreign_key_relationships_and_category_links(db_session: Session) -> None:
    organizer = _make_user(email="rel-org@example.com", role=UserRole.ORGANIZER)
    attendee = _make_user(email="rel-att@example.com", role=UserRole.ATTENDEE)
    category = EventCategory(name="Conference", description="Multi-track events.")
    db_session.add_all([organizer, attendee, category])
    db_session.commit()

    event = _make_event(organizer, slug="rel-event")
    db_session.add(event)
    db_session.commit()

    link = EventCategoryLink(event_id=event.id, category_id=category.id)
    reg = EventRegistration(event_id=event.id, attendee_id=attendee.id)
    db_session.add_all([link, reg])
    db_session.commit()

    db_session.refresh(event)
    assert event.organizer.id == organizer.id
    assert len(event.category_links) == 1
    assert event.category_links[0].category.name == "conference"
    assert len(event.registrations) == 1
    assert event.registrations[0].attendee.id == attendee.id

    # Deleting an organizer who still owns events must be restricted.
    db_session.delete(organizer)
    with pytest.raises(IntegrityError):
        db_session.commit()


def test_event_image_relationship_and_ordering(db_session: Session) -> None:
    organizer = _make_user(email="img-org@example.com", role=UserRole.ORGANIZER)
    db_session.add(organizer)
    db_session.commit()

    event = _make_event(organizer, slug="img-event")
    db_session.add(event)
    db_session.commit()

    img_second = EventImage(
        event_id=event.id,
        image_url="https://cdn.example.com/events/2.jpg",
        alt_text="Audience networking",
        display_order=1,
    )
    img_first = EventImage(
        event_id=event.id,
        image_url="https://cdn.example.com/events/1.jpg",
        alt_text="Main stage keynote",
        display_order=0,
    )
    db_session.add_all([img_second, img_first])
    db_session.commit()

    db_session.refresh(event)
    assert [img.display_order for img in event.images] == [0, 1]
    assert event.images[0].image_url == "https://cdn.example.com/events/1.jpg"


@pytest.mark.parametrize(
    "unsafe_url",
    [
        "postgresql+psycopg://u:p@localhost:5432/gatherly_dev_db",
        "postgresql+psycopg://u:p@localhost:5432/inkspire_db",
        "postgresql+psycopg://u:p@localhost:5432/stockwise_db",
        "postgresql+psycopg://u:p@localhost:5432/postgres",
        "postgresql+psycopg://u:p@localhost:5432/",
        "sqlite:///./local_dev.db",
    ],
)
def test_test_database_guard_rejects_unsafe_targets(unsafe_url: str) -> None:
    with pytest.raises(UnsafeDatabaseError):
        validate_test_database_url(unsafe_url)


def test_database_guards_accept_expected_targets() -> None:
    validate_development_database_url(
        "postgresql+psycopg://u:p@localhost:5432/gatherly_dev_db"
    )
    validate_test_database_url(
        "postgresql+psycopg://u:p@localhost:5432/gatherly_test_db"
    )
    validate_test_database_url("sqlite:///:memory:")


def test_dev_database_guard_rejects_wrong_database() -> None:
    with pytest.raises(UnsafeDatabaseError):
        validate_development_database_url(
            "postgresql+psycopg://u:p@localhost:5432/gatherly_test_db"
        )
    with pytest.raises(UnsafeDatabaseError):
        validate_development_database_url(
            "postgresql+psycopg://u:p@localhost:5432/inkspire_db"
        )


def test_demo_database_guard_enforces_exact_demo_db() -> None:
    validate_demo_database_url(
        "postgresql+psycopg://u:p@localhost:5432/gatherly_demo_db"
    )
    for bad_url in (
        "postgresql+psycopg://u:p@localhost:5432/gatherly_dev_db",
        "postgresql+psycopg://u:p@localhost:5432/gatherly_test_db",
        "postgresql+psycopg://u:p@localhost:5432/inkspire_db",
        "postgresql+psycopg://u:p@localhost:5432/stockwise_db",
        "postgresql+psycopg://u:p@localhost:5432/postgres",
        "sqlite:///:memory:",
    ):
        with pytest.raises(UnsafeDatabaseError):
            validate_demo_database_url(bad_url)
