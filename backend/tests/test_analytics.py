"""Tests for Stage 12: scoped organizer/admin event analytics endpoint."""

import uuid
from collections.abc import Generator
from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient
from sqlalchemy import event as sa_event
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_access_token, hash_password
from app.db.session import get_db
from app.main import app
from app.models.enums import EventStatus, RegistrationStatus, UserRole
from app.models.event import Event
from app.models.event_registration import EventRegistration
from app.models.user import User
from app.services.event_service import get_managed_events_analytics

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


def _create_user(
    db: Session,
    *,
    email: str,
    full_name: str = "Analytics User",
    role: UserRole = UserRole.ATTENDEE,
) -> tuple[User, dict[str, str]]:
    user = User(
        full_name=full_name,
        email=email,
        password_hash=hash_password("StrongPass123!"),
        role=role,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token, _ = create_access_token(user_id=user.id, role=user.role)
    return user, {"Authorization": f"Bearer {token}"}


def _create_event(
    db: Session,
    organizer: User,
    *,
    title: str,
    status: EventStatus,
    capacity: int,
    days_ahead: int,
) -> Event:
    start = datetime.now(UTC) + timedelta(days=days_ahead)
    evt = Event(
        organizer_id=organizer.id,
        title=title,
        slug=f"an-{uuid.uuid4().hex[:8]}",
        description="Event created for Stage 12 analytics tests.",
        venue="Civic Hall",
        city="Seattle",
        start_datetime=start,
        end_datetime=start + timedelta(hours=3),
        registration_deadline=start - timedelta(hours=12),
        total_capacity=capacity,
        status=status,
    )
    db.add(evt)
    db.commit()
    db.refresh(evt)
    return evt


def _add_registration(
    db: Session,
    event: Event,
    attendee: User,
    status: RegistrationStatus,
) -> None:
    db.add(
        EventRegistration(
            event_id=event.id,
            attendee_id=attendee.id,
            status=status,
        )
    )
    db.commit()


def _seed_analytics_data(db: Session):
    org1, org1_headers = _create_user(
        db, email="an-org1@example.com", role=UserRole.ORGANIZER
    )
    org2, org2_headers = _create_user(
        db, email="an-org2@example.com", role=UserRole.ORGANIZER
    )
    admin, admin_headers = _create_user(
        db, email="an-admin@example.com", role=UserRole.ADMIN
    )
    att1, att1_headers = _create_user(db, email="an-att1@example.com", full_name="Guest One")
    att2, _ = _create_user(db, email="an-att2@example.com", full_name="Guest Two")
    att3, _ = _create_user(db, email="an-att3@example.com", full_name="Guest Three")

    org1_draft = _create_event(
        db,
        org1,
        title="Org1 Draft",
        status=EventStatus.DRAFT,
        capacity=10,
        days_ahead=20,
    )
    org1_pub = _create_event(
        db,
        org1,
        title="Org1 Published",
        status=EventStatus.PUBLISHED,
        capacity=100,
        days_ahead=10,
    )
    org1_done = _create_event(
        db,
        org1,
        title="Org1 Completed",
        status=EventStatus.COMPLETED,
        capacity=50,
        days_ahead=-10,
    )
    org1_cancelled = _create_event(
        db,
        org1,
        title="Org1 Cancelled",
        status=EventStatus.CANCELLED,
        capacity=30,
        days_ahead=5,
    )

    org2_pub = _create_event(
        db,
        org2,
        title="Org2 Published",
        status=EventStatus.PUBLISHED,
        capacity=200,
        days_ahead=8,
    )
    _create_event(
        db,
        org2,
        title="Org2 Draft",
        status=EventStatus.DRAFT,
        capacity=40,
        days_ahead=15,
    )

    _add_registration(db, org1_pub, att1, RegistrationStatus.CONFIRMED)
    _add_registration(db, org1_pub, att2, RegistrationStatus.CONFIRMED)
    _add_registration(db, org1_pub, att3, RegistrationStatus.CANCELLED)
    _add_registration(db, org1_done, att1, RegistrationStatus.CONFIRMED)
    _add_registration(db, org1_cancelled, att2, RegistrationStatus.CANCELLED)

    _add_registration(db, org2_pub, att1, RegistrationStatus.CONFIRMED)
    _add_registration(db, org2_pub, att2, RegistrationStatus.CONFIRMED)
    _add_registration(db, org2_pub, att3, RegistrationStatus.CONFIRMED)

    return {
        "org1": org1,
        "org1_headers": org1_headers,
        "org2": org2,
        "org2_headers": org2_headers,
        "admin": admin,
        "admin_headers": admin_headers,
        "att1_headers": att1_headers,
        "org1_pub": org1_pub,
        "org1_draft": org1_draft,
        "org1_done": org1_done,
        "org1_cancelled": org1_cancelled,
    }


@pytest.mark.anyio
async def test_analytics_permissions_and_role_scoping(
    client: AsyncClient,
    db_session: Session,
) -> None:
    data = _seed_analytics_data(db_session)

    assert (await client.get("/api/v1/events/manage/analytics")).status_code == 401
    assert (
        await client.get(
            "/api/v1/events/manage/analytics", headers=data["att1_headers"]
        )
    ).status_code == 403

    org1_res = await client.get(
        "/api/v1/events/manage/analytics", headers=data["org1_headers"]
    )
    assert org1_res.status_code == 200
    org1_body = org1_res.json()
    assert org1_body["scope"] == "ORGANIZER"
    assert org1_body["total_events"] == 4
    assert {e["title"] for e in org1_body["event_performance"]} == {
        "Org1 Draft",
        "Org1 Published",
        "Org1 Completed",
        "Org1 Cancelled",
    }

    org2_body = (
        await client.get(
            "/api/v1/events/manage/analytics", headers=data["org2_headers"]
        )
    ).json()
    assert org2_body["total_events"] == 2
    assert org2_body["total_confirmed_registrations"] == 3

    admin_body = (
        await client.get(
            "/api/v1/events/manage/analytics", headers=data["admin_headers"]
        )
    ).json()
    assert admin_body["scope"] == "ADMIN"
    assert admin_body["total_events"] == 6
    assert admin_body["total_confirmed_registrations"] == 6


@pytest.mark.anyio
async def test_organizer_analytics_aggregates_and_capacity(
    client: AsyncClient,
    db_session: Session,
) -> None:
    data = _seed_analytics_data(db_session)

    res = await client.get("/api/v1/events/manage/analytics", headers=data["org1_headers"])
    assert res.status_code == 200
    body = res.json()

    assert body["total_events"] == 4
    assert body["draft_events"] == 1
    assert body["published_events"] == 1
    assert body["cancelled_events"] == 1
    assert body["completed_events"] == 1
    assert body["upcoming_published_events"] == 1
    assert body["total_confirmed_registrations"] == 3
    assert body["total_cancelled_registrations"] == 2
    assert body["published_capacity"] == 100
    assert body["published_confirmed_registrations"] == 2
    assert body["published_utilization_percent"] == 2.0
    assert body["upcoming_published_capacity"] == 100
    assert body["available_seats"] == 98

    perf = {item["title"]: item for item in body["event_performance"]}
    assert len(perf) == 4
    published = perf["Org1 Published"]
    assert published["status"] == "PUBLISHED"
    assert published["confirmed_registrations"] == 2
    assert published["cancelled_registrations"] == 1
    assert published["remaining_capacity"] == 98
    assert published["utilization_percent"] == 2.0
    assert published["is_upcoming"] is True

    completed = perf["Org1 Completed"]
    assert completed["confirmed_registrations"] == 1
    assert completed["remaining_capacity"] == 49
    assert completed["utilization_percent"] == 2.0
    assert completed["is_upcoming"] is False

    draft = perf["Org1 Draft"]
    assert draft["confirmed_registrations"] == 0
    assert draft["utilization_percent"] == 0.0

    # Ordered by confirmed registrations descending.
    assert body["event_performance"][0]["title"] == "Org1 Published"


@pytest.mark.anyio
async def test_admin_analytics_matches_admin_dashboard_and_handles_pagination(
    client: AsyncClient,
    db_session: Session,
) -> None:
    data = _seed_analytics_data(db_session)

    analytics = (
        await client.get(
            "/api/v1/events/manage/analytics", headers=data["admin_headers"]
        )
    ).json()
    dashboard = (
        await client.get("/api/v1/admin/dashboard", headers=data["admin_headers"])
    ).json()

    assert analytics["total_events"] == 6
    assert analytics["draft_events"] == 2
    assert analytics["published_events"] == 2
    assert analytics["cancelled_events"] == 1
    assert analytics["completed_events"] == 1
    assert analytics["upcoming_published_events"] == 2
    assert analytics["total_confirmed_registrations"] == 6
    assert analytics["published_capacity"] == 300
    assert analytics["published_confirmed_registrations"] == 5
    assert analytics["published_utilization_percent"] == 1.7
    assert analytics["available_seats"] == 295

    # Consistent with the ten platform-wide admin dashboard metrics.
    assert analytics["total_events"] == dashboard["total_events"]
    assert analytics["draft_events"] == dashboard["draft_events"]
    assert analytics["published_events"] == dashboard["published_events"]
    assert analytics["cancelled_events"] == dashboard["cancelled_events"]
    assert analytics["completed_events"] == dashboard["completed_events"]
    assert analytics["upcoming_published_events"] == dashboard["upcoming_published_events"]
    assert (
        analytics["total_confirmed_registrations"]
        == dashboard["total_confirmed_registrations"]
    )

    # Pagination on the management list does not change aggregate totals.
    paged = (
        await client.get(
            "/api/v1/events/manage?page=1&page_size=1", headers=data["admin_headers"]
        )
    ).json()
    assert paged["total"] == 6
    assert len(paged["items"]) == 1

    analytics_again = (
        await client.get(
            "/api/v1/events/manage/analytics", headers=data["admin_headers"]
        )
    ).json()
    assert analytics_again["total_events"] == 6
    assert len(analytics_again["event_performance"]) == 6

    # Organizer list is likewise independent of analytics totals.
    org_page = (
        await client.get(
            "/api/v1/events/manage?page=1&page_size=1&status=PUBLISHED",
            headers=data["org1_headers"],
        )
    ).json()
    assert org_page["total"] == 1
    org_analytics = (
        await client.get(
            "/api/v1/events/manage/analytics", headers=data["org1_headers"]
        )
    ).json()
    assert org_analytics["total_events"] == 4
    assert org_analytics["published_events"] == 1


@pytest.mark.anyio
async def test_analytics_uses_constant_query_count(
    db_session: Session,
) -> None:
    data = _seed_analytics_data(db_session)
    engine = db_session.get_bind()
    statements: list[str] = []

    def _record(_conn, _cursor, statement, _parameters, _context, _executemany):
        statements.append(statement)

    sa_event.listen(engine, "before_cursor_execute", _record)
    try:
        result = get_managed_events_analytics(db_session, data["org1"])
    finally:
        sa_event.remove(engine, "before_cursor_execute", _record)

    assert result.total_events == 4
    assert len(statements) == 3


@pytest.mark.anyio
async def test_analytics_empty_scope_returns_zeroes(
    client: AsyncClient,
    db_session: Session,
) -> None:
    _org, org_headers = _create_user(
        db_session, email="an-empty-org@example.com", role=UserRole.ORGANIZER
    )
    res = await client.get("/api/v1/events/manage/analytics", headers=org_headers)
    assert res.status_code == 200
    body = res.json()
    assert body["scope"] == "ORGANIZER"
    assert body["total_events"] == 0
    assert body["total_confirmed_registrations"] == 0
    assert body["total_cancelled_registrations"] == 0
    assert body["available_seats"] == 0
    assert body["published_utilization_percent"] == 0.0
    assert body["event_performance"] == []
