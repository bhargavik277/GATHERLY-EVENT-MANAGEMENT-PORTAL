"""Comprehensive tests for Stage 5: registrations, cancellation, capacity, and rosters."""

import uuid
from collections.abc import Generator
from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_access_token, hash_password
from app.db.session import get_db
from app.main import app
from app.models.enums import EventStatus, UserRole
from app.models.event import Event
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


def _create_user(
    db_session: Session,
    *,
    email: str,
    full_name: str = "Test User",
    role: UserRole = UserRole.ATTENDEE,
) -> tuple[User, dict[str, str]]:
    user = User(
        full_name=full_name,
        email=email,
        password_hash=hash_password("StrongPass123!"),
        role=role,
        is_active=True,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    token, _ = create_access_token(user_id=user.id, role=user.role)
    return user, {"Authorization": f"Bearer {token}"}


def _create_event(
    db_session: Session,
    organizer: User,
    *,
    slug: str | None = None,
    capacity: int = 2,
    status: EventStatus = EventStatus.PUBLISHED,
    start_offset_days: int = 10,
    deadline_offset_days: int = 9,
) -> Event:
    start = datetime.now(UTC) + timedelta(days=start_offset_days)
    end = start + timedelta(hours=3)
    deadline = datetime.now(UTC) + timedelta(days=deadline_offset_days)
    if deadline > start:
        deadline = start - timedelta(hours=1)
    event = Event(
        organizer_id=organizer.id,
        title="Gatherly Registration Test Event",
        slug=slug or f"reg-event-{uuid.uuid4().hex[:8]}",
        description="Event used to verify registration and capacity rules.",
        venue="Hall C",
        city="Seattle",
        start_datetime=start,
        end_datetime=end,
        registration_deadline=deadline,
        total_capacity=capacity,
        status=status,
    )
    db_session.add(event)
    db_session.commit()
    db_session.refresh(event)
    return event


@pytest.mark.anyio
async def test_registration_success_and_role_restrictions(
    client: AsyncClient,
    db_session: Session,
) -> None:
    org, org_headers = _create_user(
        db_session, email="reg-org@example.com", role=UserRole.ORGANIZER
    )
    _admin, admin_headers = _create_user(
        db_session, email="reg-admin@example.com", role=UserRole.ADMIN
    )
    att, att_headers = _create_user(
        db_session, email="reg-att@example.com", role=UserRole.ATTENDEE
    )
    event = _create_event(db_session, org, capacity=2)

    # Unauthenticated, organizer, and admin rejected
    assert (
        await client.post("/api/v1/registrations/", json={"event_id": str(event.id)})
    ).status_code == 401
    assert (
        await client.post(
            "/api/v1/registrations/",
            json={"event_id": str(event.id)},
            headers=org_headers,
        )
    ).status_code == 403
    assert (
        await client.post(
            "/api/v1/registrations/",
            json={"event_id": str(event.id)},
            headers=admin_headers,
        )
    ).status_code == 403

    # Forbidden extra fields rejected
    assert (
        await client.post(
            "/api/v1/registrations/",
            json={"event_id": str(event.id), "attendee_id": str(att.id)},
            headers=att_headers,
        )
    ).status_code == 422

    # Attendee registers successfully
    res = await client.post(
        "/api/v1/registrations/",
        json={"event_id": str(event.id)},
        headers=att_headers,
    )
    assert res.status_code == 201
    data = res.json()
    assert data["event_id"] == str(event.id)
    assert data["attendee_id"] == str(att.id)
    assert data["status"] == "CONFIRMED"
    assert data["cancelled_at"] is None

    # Duplicate active registration rejected
    dup = await client.post(
        "/api/v1/registrations/",
        json={"event_id": str(event.id)},
        headers=att_headers,
    )
    assert dup.status_code == 409


@pytest.mark.anyio
async def test_registration_rejected_for_non_published_past_and_expired_events(
    client: AsyncClient,
    db_session: Session,
) -> None:
    org, _ = _create_user(db_session, email="state-org@example.com", role=UserRole.ORGANIZER)
    _att, att_headers = _create_user(
        db_session, email="state-att@example.com", role=UserRole.ATTENDEE
    )

    draft = _create_event(db_session, org, status=EventStatus.DRAFT)
    cancelled = _create_event(db_session, org, status=EventStatus.CANCELLED)
    completed = _create_event(db_session, org, status=EventStatus.COMPLETED)
    past = _create_event(db_session, org, start_offset_days=-2, deadline_offset_days=-3)
    expired_dl = _create_event(db_session, org, start_offset_days=5, deadline_offset_days=-1)

    for evt in (draft, cancelled, completed, past, expired_dl):
        resp = await client.post(
            "/api/v1/registrations/",
            json={"event_id": str(evt.id)},
            headers=att_headers,
        )
        assert resp.status_code == 409, f"Expected 409 for event status={evt.status}"


@pytest.mark.anyio
async def test_capacity_enforcement_cancellation_and_reactivation(
    client: AsyncClient,
    db_session: Session,
) -> None:
    org, _ = _create_user(db_session, email="cap-org@example.com", role=UserRole.ORGANIZER)
    _admin, admin_headers = _create_user(
        db_session, email="cap-admin@example.com", role=UserRole.ADMIN
    )
    att1, att1_headers = _create_user(
        db_session, email="cap-att1@example.com", role=UserRole.ATTENDEE
    )
    att2, att2_headers = _create_user(
        db_session, email="cap-att2@example.com", role=UserRole.ATTENDEE
    )
    att3, att3_headers = _create_user(
        db_session, email="cap-att3@example.com", role=UserRole.ATTENDEE
    )

    event = _create_event(db_session, org, capacity=2)

    # Initial availability
    avail0 = await client.get(f"/api/v1/events/{event.id}/availability")
    assert avail0.status_code == 200
    assert avail0.json()["remaining_capacity"] == 2
    assert avail0.json()["availability_status"] == "OPEN"
    assert avail0.json()["is_available"] is True

    # Fill to capacity
    r1 = await client.post(
        "/api/v1/registrations/", json={"event_id": str(event.id)}, headers=att1_headers
    )
    r2 = await client.post(
        "/api/v1/registrations/", json={"event_id": str(event.id)}, headers=att2_headers
    )
    assert r1.status_code == 201 and r2.status_code == 201
    reg1_id = r1.json()["id"]

    # Third attendee blocked
    r3 = await client.post(
        "/api/v1/registrations/", json={"event_id": str(event.id)}, headers=att3_headers
    )
    assert r3.status_code == 409

    avail_full = await client.get(f"/api/v1/events/{event.id}/availability")
    assert avail_full.json()["remaining_capacity"] == 0
    assert avail_full.json()["availability_status"] == "FULL"
    assert avail_full.json()["is_available"] is False

    # Other attendee cannot cancel reg1
    assert (
        await client.post(
            f"/api/v1/registrations/{reg1_id}/cancel", headers=att2_headers
        )
    ).status_code == 403

    # Owner cancels reg1
    canc = await client.post(
        f"/api/v1/registrations/{reg1_id}/cancel", headers=att1_headers
    )
    assert canc.status_code == 200
    assert canc.json()["status"] == "CANCELLED"
    assert canc.json()["cancelled_at"] is not None

    # Double cancel rejected
    assert (
        await client.post(
            f"/api/v1/registrations/{reg1_id}/cancel", headers=att1_headers
        )
    ).status_code == 409

    # Seat freed: att3 registers and fills capacity again
    r3_ok = await client.post(
        "/api/v1/registrations/", json={"event_id": str(event.id)}, headers=att3_headers
    )
    assert r3_ok.status_code == 201

    # att1 tries to reactivate while event is full -> 409
    assert (
        await client.post(
            "/api/v1/registrations/", json={"event_id": str(event.id)}, headers=att1_headers
        )
    ).status_code == 409

    # Admin cancels att2's registration -> seat freed
    r2_id = r2.json()["id"]
    assert (
        await client.post(
            f"/api/v1/registrations/{r2_id}/cancel", headers=admin_headers
        )
    ).status_code == 200

    # att1 reactivates cancelled record -> 200 OK
    react = await client.post(
        "/api/v1/registrations/", json={"event_id": str(event.id)}, headers=att1_headers
    )
    assert react.status_code == 200
    assert react.json()["id"] == reg1_id
    assert react.json()["status"] == "CONFIRMED"
    assert react.json()["cancelled_at"] is None
    assert att1.id != att2.id and att2.id != att3.id


@pytest.mark.anyio
async def test_cancel_after_event_started_rejected(
    client: AsyncClient,
    db_session: Session,
) -> None:
    org, _ = _create_user(db_session, email="start-org@example.com", role=UserRole.ORGANIZER)
    _att, att_headers = _create_user(
        db_session, email="start-att@example.com", role=UserRole.ATTENDEE
    )
    event = _create_event(db_session, org, capacity=5)

    reg = await client.post(
        "/api/v1/registrations/", json={"event_id": str(event.id)}, headers=att_headers
    )
    reg_id = reg.json()["id"]

    # Move event start into the past
    past_start = datetime.now(UTC) - timedelta(hours=1)
    event.registration_deadline = past_start - timedelta(hours=2)
    event.start_datetime = past_start
    event.end_datetime = past_start + timedelta(hours=3)
    db_session.commit()

    assert (
        await client.post(
            f"/api/v1/registrations/{reg_id}/cancel", headers=att_headers
        )
    ).status_code == 409


@pytest.mark.anyio
async def test_rosters_my_registrations_and_detail_authorization(
    client: AsyncClient,
    db_session: Session,
) -> None:
    org1, org1_headers = _create_user(
        db_session, email="rost-org1@example.com", role=UserRole.ORGANIZER
    )
    _org2, org2_headers = _create_user(
        db_session, email="rost-org2@example.com", role=UserRole.ORGANIZER
    )
    _admin, admin_headers = _create_user(
        db_session, email="rost-admin@example.com", role=UserRole.ADMIN
    )
    att1, att1_headers = _create_user(
        db_session,
        email="rost-att1@example.com",
        full_name="Alice Attendee",
        role=UserRole.ATTENDEE,
    )
    _att2, att2_headers = _create_user(
        db_session, email="rost-att2@example.com", role=UserRole.ATTENDEE
    )

    event = _create_event(db_session, org1, capacity=10)
    reg = await client.post(
        "/api/v1/registrations/", json={"event_id": str(event.id)}, headers=att1_headers
    )
    reg_id = reg.json()["id"]

    # Attendee sees own registrations only
    my_res = await client.get("/api/v1/registrations/my", headers=att1_headers)
    assert my_res.status_code == 200
    assert my_res.json()["total"] == 1
    assert my_res.json()["items"][0]["id"] == reg_id
    assert "password_hash" not in my_res.json()["items"][0]["attendee"]
    assert "email" not in my_res.json()["items"][0]["attendee"]

    # Organizers & admins cannot call /my
    assert (await client.get("/api/v1/registrations/my", headers=org1_headers)).status_code == 403
    assert (await client.get("/api/v1/registrations/my", headers=admin_headers)).status_code == 403

    # Roster access: owner & admin 200; other organizer & attendee 403
    owner_roster = await client.get(
        f"/api/v1/events/{event.id}/registrations", headers=org1_headers
    )
    assert owner_roster.status_code == 200
    assert owner_roster.json()["total"] == 1
    assert owner_roster.json()["items"][0]["attendee"]["full_name"] == "Alice Attendee"
    assert (
        await client.get(f"/api/v1/events/{event.id}/registrations", headers=admin_headers)
    ).status_code == 200
    assert (
        await client.get(f"/api/v1/events/{event.id}/registrations", headers=org2_headers)
    ).status_code == 403
    assert (
        await client.get(f"/api/v1/events/{event.id}/registrations", headers=att1_headers)
    ).status_code == 403

    # Detail access: attendee owner, event owner, admin -> 200; others -> 403
    assert (
        await client.get(f"/api/v1/registrations/{reg_id}", headers=att1_headers)
    ).status_code == 200
    assert (
        await client.get(f"/api/v1/registrations/{reg_id}", headers=org1_headers)
    ).status_code == 200
    assert (
        await client.get(f"/api/v1/registrations/{reg_id}", headers=admin_headers)
    ).status_code == 200
    assert (
        await client.get(f"/api/v1/registrations/{reg_id}", headers=att2_headers)
    ).status_code == 403
    assert (
        await client.get(f"/api/v1/registrations/{reg_id}", headers=org2_headers)
    ).status_code == 403
    assert att1.id is not None
