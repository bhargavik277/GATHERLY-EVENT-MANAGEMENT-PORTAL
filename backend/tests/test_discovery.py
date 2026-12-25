"""Comprehensive tests for Stage 6: advanced discovery, search, filtering, and sorting."""

import uuid
from collections.abc import Generator
from datetime import UTC, datetime, timedelta
from urllib.parse import quote

import pytest
from httpx import AsyncClient
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password
from app.db.session import get_db
from app.main import app
from app.models.enums import EventStatus, RegistrationStatus, UserRole
from app.models.event import Event
from app.models.event_category import EventCategory
from app.models.event_category_link import EventCategoryLink
from app.models.event_image import EventImage
from app.models.event_registration import EventRegistration
from app.models.user import User

TEST_JWT_SECRET = "test-only-jwt-secret-key-with-sufficient-entropy-0123456789"


@pytest.fixture(autouse=True)
def _override_db_and_jwt_secret(
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> Generator[None, None, None]:
    monkeypatch.setattr(settings, "jwt_secret_key", TEST_JWT_SECRET)
    monkeypatch.setattr(settings, "jwt_algorithm", "HS256")
    monkeypatch.setattr(settings, "jwt_access_token_expire_minutes", 30)

    def _get_test_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = _get_test_db
    try:
        yield
    finally:
        app.dependency_overrides.pop(get_db, None)


def _user(db: Session, email: str, role: UserRole = UserRole.ATTENDEE) -> User:
    u = User(
        full_name="Test User",
        email=email,
        password_hash=hash_password("StrongPass123!"),
        role=role,
        is_active=True,
    )
    db.add(u)
    db.commit()
    db.refresh(u)
    return u


def _event(
    db: Session,
    organizer: User,
    *,
    title: str,
    description: str = "A well-organized gathering for professionals.",
    venue: str = "Main Hall",
    city: str = "Seattle",
    start_offset_days: int = 10,
    capacity: int = 10,
    status: EventStatus = EventStatus.PUBLISHED,
    created_at: datetime | None = None,
) -> Event:
    start = datetime.now(UTC) + timedelta(days=start_offset_days)
    evt = Event(
        organizer_id=organizer.id,
        title=title,
        slug=f"disc-{uuid.uuid4().hex[:10]}",
        description=description,
        venue=venue,
        city=city,
        start_datetime=start,
        end_datetime=start + timedelta(hours=3),
        registration_deadline=start - timedelta(hours=6),
        total_capacity=capacity,
        status=status,
    )
    if created_at is not None:
        evt.created_at = created_at
    db.add(evt)
    db.commit()
    db.refresh(evt)
    return evt


@pytest.mark.anyio
async def test_search_fields_wildcards_and_unicode(
    client: AsyncClient,
    db_session: Session,
) -> None:
    org = _user(db_session, "s-org@example.com", UserRole.ORGANIZER)
    e1 = _event(
        db_session,
        org,
        title="100% Real_Deal Summit",
        description="Explore practical distributed systems.",
        venue="Pioneer Loft",
        city="Seattle",
    )
    e2 = _event(
        db_session,
        org,
        title="Designers Meetup",
        description="Café conversations on typography in München.",
        venue="Atelier Nord",
        city="Berlin",
    )
    # Attach an image to verify primary_image_url
    db_session.add(
        EventImage(
            event_id=e1.id,
            image_url="https://cdn.example.com/e1-cover.jpg",
            alt_text="Cover",
            display_order=0,
        )
    )
    db_session.commit()

    # Title match & case-insensitive whitespace trimming
    r_title = await client.get("/api/v1/events/?search=%20%20REAL_DEAL%20%20")
    assert r_title.status_code == 200
    assert r_title.json()["total"] == 1
    assert r_title.json()["items"][0]["id"] == str(e1.id)
    assert r_title.json()["items"][0]["primary_image_url"] == "https://cdn.example.com/e1-cover.jpg"

    # Wildcard escaping: "100%" must match e1 literally, "%" alone must NOT match e2
    assert (await client.get(f"/api/v1/events/?search={quote('100%')}")).json()["total"] == 1
    assert (await client.get(f"/api/v1/events/?search={quote('%%%')}")).json()["total"] == 0
    assert (await client.get(f"/api/v1/events/?search={quote('RealXDeal')}")).json()["total"] == 0

    # Description match
    assert (await client.get("/api/v1/events/?search=distributed")).json()["total"] == 1

    # Location match (venue and city)
    assert (await client.get("/api/v1/events/?location=pioneer")).json()["total"] == 1
    assert (await client.get("/api/v1/events/?location=berlin")).json()["total"] == 1

    # Unicode search
    r_uni = await client.get(f"/api/v1/events/?search={quote('café')}")
    assert r_uni.status_code == 200
    assert r_uni.json()["total"] == 1
    assert r_uni.json()["items"][0]["id"] == str(e2.id)

    # Empty / whitespace search acts as no filter
    assert (await client.get("/api/v1/events/?search=%20%20%20")).json()["total"] == 2


@pytest.mark.anyio
async def test_category_slug_and_name_filtering_without_duplicates(
    client: AsyncClient,
    db_session: Session,
) -> None:
    org = _user(db_session, "c-org@example.com", UserRole.ORGANIZER)
    c1 = EventCategory(name="Tech Workshops")
    c2 = EventCategory(name="Cloud Design")
    db_session.add_all([c1, c2])
    db_session.commit()

    evt = _event(db_session, org, title="Multi-Category Event")
    db_session.add_all(
        [
            EventCategoryLink(event_id=evt.id, category_id=c1.id),
            EventCategoryLink(event_id=evt.id, category_id=c2.id),
        ]
    )
    db_session.commit()

    # Exact name (case-insensitive)
    r_name = await client.get(f"/api/v1/events/?category={quote('TECH WORKSHOPS')}")
    assert r_name.status_code == 200
    assert r_name.json()["total"] == 1

    # Slug form matches normalized name
    r_slug = await client.get("/api/v1/events/?category=tech-workshops")
    assert r_slug.status_code == 200
    assert r_slug.json()["total"] == 1
    assert len(r_slug.json()["items"]) == 1

    # All listing returns event exactly once despite 2 category links
    r_all = await client.get("/api/v1/events/")
    assert r_all.json()["total"] == 1
    assert len(r_all.json()["items"]) == 1


@pytest.mark.anyio
async def test_date_filters_and_invalid_range(
    client: AsyncClient,
    db_session: Session,
) -> None:
    org = _user(db_session, "d-org@example.com", UserRole.ORGANIZER)
    e_early = _event(db_session, org, title="Early Event", start_offset_days=5)
    e_mid = _event(db_session, org, title="Mid Event", start_offset_days=10)
    e_late = _event(db_session, org, title="Late Event", start_offset_days=20)

    # Inclusive start_date & end_date
    sd = quote(e_mid.start_datetime.isoformat())
    ed = quote(e_mid.start_datetime.isoformat())
    exact = await client.get(f"/api/v1/events/?start_date={sd}&end_date={ed}")
    assert exact.status_code == 200
    assert exact.json()["total"] == 1
    assert exact.json()["items"][0]["id"] == str(e_mid.id)

    # Start only
    r_start = await client.get(f"/api/v1/events/?start_date={sd}")
    assert r_start.json()["total"] == 2
    assert {item["id"] for item in r_start.json()["items"]} == {str(e_mid.id), str(e_late.id)}

    # Invalid range (start > end) -> 400
    bad = await client.get(
        f"/api/v1/events/?start_date={quote(e_late.start_datetime.isoformat())}"
        f"&end_date={quote(e_early.start_datetime.isoformat())}"
    )
    assert bad.status_code == 400


@pytest.mark.anyio
async def test_availability_filtering_sorting_and_cancelled_exclusion(
    client: AsyncClient,
    db_session: Session,
) -> None:
    org1 = _user(db_session, "a-org1@example.com", UserRole.ORGANIZER)
    org2 = _user(db_session, "a-org2@example.com", UserRole.ORGANIZER)
    att1 = _user(db_session, "a-att1@example.com")
    att2 = _user(db_session, "a-att2@example.com")

    now = datetime.now(UTC)
    full_evt = _event(
        db_session,
        org1,
        title="Full Event",
        capacity=1,
        start_offset_days=15,
        created_at=now - timedelta(days=3),
    )
    popular_evt = _event(
        db_session,
        org2,
        title="Popular Event",
        capacity=10,
        start_offset_days=25,
        created_at=now - timedelta(days=1),
    )
    empty_evt = _event(
        db_session,
        org1,
        title="Empty Event",
        capacity=5,
        start_offset_days=5,
        created_at=now - timedelta(days=2),
    )
    # Hidden non-published events
    _event(db_session, org1, title="Draft Hidden", status=EventStatus.DRAFT)
    _event(db_session, org1, title="Cancelled Hidden", status=EventStatus.CANCELLED)
    _event(db_session, org1, title="Completed Hidden", status=EventStatus.COMPLETED)

    db_session.add_all(
        [
            EventRegistration(
                event_id=full_evt.id,
                attendee_id=att1.id,
                status=RegistrationStatus.CONFIRMED,
            ),
            # Cancelled registration on empty_evt must NOT count!
            EventRegistration(
                event_id=empty_evt.id,
                attendee_id=att1.id,
                status=RegistrationStatus.CANCELLED,
            ),
            EventRegistration(
                event_id=popular_evt.id,
                attendee_id=att1.id,
                status=RegistrationStatus.CONFIRMED,
            ),
            EventRegistration(
                event_id=popular_evt.id,
                attendee_id=att2.id,
                status=RegistrationStatus.CONFIRMED,
            ),
        ]
    )
    db_session.commit()

    # Availability filter
    avail = await client.get("/api/v1/events/?availability=available")
    assert avail.json()["total"] == 2
    assert {i["id"] for i in avail.json()["items"]} == {str(popular_evt.id), str(empty_evt.id)}

    full = await client.get("/api/v1/events/?availability=full")
    assert full.json()["total"] == 1
    assert full.json()["items"][0]["id"] == str(full_evt.id)
    assert full.json()["items"][0]["remaining_capacity"] == 0

    # Organizer filter
    org_res = await client.get(f"/api/v1/events/?organizer_id={org2.id}")
    assert org_res.json()["total"] == 1
    assert org_res.json()["items"][0]["id"] == str(popular_evt.id)

    # Sort by date asc / desc
    date_asc = (await client.get("/api/v1/events/?sort_by=date&sort_order=asc")).json()["items"]
    assert [i["id"] for i in date_asc] == [str(empty_evt.id), str(full_evt.id), str(popular_evt.id)]
    date_desc = (await client.get("/api/v1/events/?sort_by=date&sort_order=desc")).json()["items"]
    assert [i["id"] for i in date_desc] == [
        str(popular_evt.id),
        str(full_evt.id),
        str(empty_evt.id),
    ]

    # Sort by newest desc
    newest = (await client.get("/api/v1/events/?sort_by=newest&sort_order=desc")).json()["items"]
    assert [i["id"] for i in newest] == [str(popular_evt.id), str(empty_evt.id), str(full_evt.id)]

    # Sort by popularity desc / /popular endpoint
    pop = (await client.get("/api/v1/events/popular")).json()["items"]
    assert [i["id"] for i in pop] == [str(popular_evt.id), str(full_evt.id), str(empty_evt.id)]
    assert pop[0]["confirmed_registrations"] == 2
    assert pop[2]["confirmed_registrations"] == 0

    # Pagination boundaries
    page2 = await client.get("/api/v1/events/?page=2&page_size=2")
    assert page2.status_code == 200
    assert page2.json()["total"] == 3
    assert len(page2.json()["items"]) == 1
    assert (await client.get("/api/v1/events/?page_size=101")).status_code == 422


@pytest.mark.anyio
async def test_upcoming_excludes_past_events_and_orders_nearest_first(
    client: AsyncClient,
    db_session: Session,
) -> None:
    org = _user(db_session, "u-org@example.com", UserRole.ORGANIZER)
    _event(db_session, org, title="Past Published", start_offset_days=-3)
    soon = _event(db_session, org, title="Soon Event", start_offset_days=2)
    later = _event(db_session, org, title="Later Event", start_offset_days=12)

    res = await client.get("/api/v1/events/upcoming")
    assert res.status_code == 200
    body = res.json()
    assert body["total"] == 2
    assert [i["id"] for i in body["items"]] == [str(soon.id), str(later.id)]
