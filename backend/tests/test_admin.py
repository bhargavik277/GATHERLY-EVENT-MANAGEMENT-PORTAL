"""Tests for Stage 11: /events/manage and ADMIN-only platform administration APIs."""

import uuid
from collections.abc import Generator
from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_access_token, hash_password
from app.db.session import get_db
from app.main import app
from app.models.enums import EventStatus, RegistrationStatus, UserRole
from app.models.event import Event
from app.models.event_category import EventCategory
from app.models.event_category_link import EventCategoryLink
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


def _create_user(
    db: Session,
    *,
    email: str,
    full_name: str = "Test User",
    role: UserRole = UserRole.ATTENDEE,
    is_active: bool = True,
) -> tuple[User, dict[str, str]]:
    u = User(
        full_name=full_name,
        email=email,
        password_hash=hash_password("StrongPass123!"),
        role=role,
        is_active=is_active,
    )
    db.add(u)
    db.commit()
    db.refresh(u)
    token, _ = create_access_token(user_id=u.id, role=u.role)
    return u, {"Authorization": f"Bearer {token}"}


def _create_event(
    db: Session,
    organizer: User,
    *,
    title: str,
    status: EventStatus = EventStatus.DRAFT,
    days_ahead: int = 10,
) -> Event:
    start = datetime.now(UTC) + timedelta(days=days_ahead)
    evt = Event(
        organizer_id=organizer.id,
        title=title,
        slug=f"adm-{uuid.uuid4().hex[:8]}",
        description="Event created for Stage 11 administration tests.",
        venue="Civic Hall",
        city="Seattle",
        start_datetime=start,
        end_datetime=start + timedelta(hours=3),
        registration_deadline=start - timedelta(hours=12),
        total_capacity=20,
        status=status,
    )
    db.add(evt)
    db.commit()
    db.refresh(evt)
    return evt


@pytest.mark.anyio
async def test_events_manage_permissions_ownership_and_status_filter(
    client: AsyncClient,
    db_session: Session,
) -> None:
    _admin, admin_headers = _create_user(
        db_session, email="m-admin@example.com", role=UserRole.ADMIN
    )
    org1, org1_headers = _create_user(
        db_session, email="m-org1@example.com", role=UserRole.ORGANIZER
    )
    org2, _org2_headers = _create_user(
        db_session, email="m-org2@example.com", role=UserRole.ORGANIZER
    )
    _att, att_headers = _create_user(
        db_session, email="m-att@example.com", role=UserRole.ATTENDEE
    )

    _create_event(db_session, org1, title="Org1 Draft", status=EventStatus.DRAFT)
    _create_event(db_session, org1, title="Org1 Published", status=EventStatus.PUBLISHED)
    _create_event(db_session, org2, title="Org2 Cancelled", status=EventStatus.CANCELLED)

    # Unauthenticated & attendee rejected
    assert (await client.get("/api/v1/events/manage")).status_code == 401
    assert (
        await client.get("/api/v1/events/manage", headers=att_headers)
    ).status_code == 403

    # Organizer sees only own events across all statuses
    org_res = await client.get("/api/v1/events/manage", headers=org1_headers)
    assert org_res.status_code == 200
    assert org_res.json()["total"] == 2

    org_drafts = await client.get("/api/v1/events/manage?status=DRAFT", headers=org1_headers)
    assert org_drafts.json()["total"] == 1
    assert org_drafts.json()["items"][0]["title"] == "Org1 Draft"

    # Admin sees all events across all organizers & statuses
    adm_res = await client.get("/api/v1/events/manage", headers=admin_headers)
    assert adm_res.status_code == 200
    assert adm_res.json()["total"] == 3


@pytest.mark.anyio
async def test_admin_dashboard_metrics_and_authorization(
    client: AsyncClient,
    db_session: Session,
) -> None:
    _admin, admin_headers = _create_user(
        db_session, email="dash-admin@example.com", role=UserRole.ADMIN
    )
    org, org_headers = _create_user(
        db_session, email="dash-org@example.com", role=UserRole.ORGANIZER
    )
    att, att_headers = _create_user(
        db_session, email="dash-att@example.com", role=UserRole.ATTENDEE
    )
    _create_user(
        db_session, email="dash-off@example.com", role=UserRole.ATTENDEE, is_active=False
    )

    _create_event(db_session, org, title="Draft 1", status=EventStatus.DRAFT)
    pub = _create_event(db_session, org, title="Pub 1", status=EventStatus.PUBLISHED, days_ahead=5)
    _create_event(db_session, org, title="Canc 1", status=EventStatus.CANCELLED)
    _create_event(db_session, org, title="Comp 1", status=EventStatus.COMPLETED, days_ahead=-5)

    db_session.add(
        EventRegistration(
            event_id=pub.id, attendee_id=att.id, status=RegistrationStatus.CONFIRMED
        )
    )
    db_session.commit()

    assert (await client.get("/api/v1/admin/dashboard")).status_code == 401
    assert (
        await client.get("/api/v1/admin/dashboard", headers=org_headers)
    ).status_code == 403
    assert (
        await client.get("/api/v1/admin/dashboard", headers=att_headers)
    ).status_code == 403

    res = await client.get("/api/v1/admin/dashboard", headers=admin_headers)
    assert res.status_code == 200
    m = res.json()
    assert m["total_users"] == 4
    assert m["active_users"] == 3
    assert m["inactive_users"] == 1
    assert m["total_events"] == 4
    assert m["draft_events"] == 1
    assert m["published_events"] == 1
    assert m["cancelled_events"] == 1
    assert m["completed_events"] == 1
    assert m["upcoming_published_events"] == 1
    assert m["total_confirmed_registrations"] == 1


@pytest.mark.anyio
async def test_admin_users_listing_and_safety_guards(
    client: AsyncClient,
    db_session: Session,
) -> None:
    admin1, admin1_headers = _create_user(
        db_session, email="u-admin1@example.com", full_name="Primary Admin", role=UserRole.ADMIN
    )
    att, _ = _create_user(
        db_session, email="u-alice@example.com", full_name="Alice Member", role=UserRole.ATTENDEE
    )

    # Search and role filter
    search_res = await client.get(
        "/api/v1/admin/users?search=alice&role=ATTENDEE", headers=admin1_headers
    )
    assert search_res.status_code == 200
    assert search_res.json()["total"] == 1
    assert "password_hash" not in search_res.json()["items"][0]

    # Self-deactivation blocked
    assert (
        await client.patch(
            f"/api/v1/admin/users/{admin1.id}",
            json={"is_active": False},
            headers=admin1_headers,
        )
    ).status_code == 409

    # Self-demotion (last active admin) blocked
    assert (
        await client.patch(
            f"/api/v1/admin/users/{admin1.id}",
            json={"role": "ATTENDEE"},
            headers=admin1_headers,
        )
    ).status_code == 409

    # Deactivate and reactivate attendee
    deact = await client.patch(
        f"/api/v1/admin/users/{att.id}",
        json={"is_active": False},
        headers=admin1_headers,
    )
    assert deact.status_code == 200
    assert deact.json()["is_active"] is False

    # Inactive filter finds deactivated user
    inact_list = await client.get("/api/v1/admin/users?is_active=false", headers=admin1_headers)
    assert inact_list.json()["total"] == 1

    # Add second admin so deactivating admin2 works
    admin2, _ = _create_user(
        db_session, email="u-admin2@example.com", full_name="Second Admin", role=UserRole.ADMIN
    )
    deact_admin2 = await client.patch(
        f"/api/v1/admin/users/{admin2.id}",
        json={"is_active": False},
        headers=admin1_headers,
    )
    assert deact_admin2.status_code == 200


@pytest.mark.anyio
async def test_admin_registrations_listing_and_filters(
    client: AsyncClient,
    db_session: Session,
) -> None:
    _admin, admin_headers = _create_user(
        db_session, email="r-admin@example.com", role=UserRole.ADMIN
    )
    org, _ = _create_user(db_session, email="r-org@example.com", role=UserRole.ORGANIZER)
    att1, att1_headers = _create_user(db_session, email="r-att1@example.com", full_name="Guest One")
    att2, _ = _create_user(db_session, email="r-att2@example.com", full_name="Guest Two")
    evt = _create_event(db_session, org, title="Admin Reg Event", status=EventStatus.PUBLISHED)

    db_session.add_all(
        [
            EventRegistration(
                event_id=evt.id, attendee_id=att1.id, status=RegistrationStatus.CONFIRMED
            ),
            EventRegistration(
                event_id=evt.id, attendee_id=att2.id, status=RegistrationStatus.CANCELLED
            ),
        ]
    )
    db_session.commit()

    all_res = await client.get("/api/v1/admin/registrations", headers=admin_headers)
    assert all_res.status_code == 200
    assert all_res.json()["total"] == 2

    conf_res = await client.get(
        f"/api/v1/admin/registrations?status=CONFIRMED&event_id={evt.id}",
        headers=admin_headers,
    )
    assert conf_res.json()["total"] == 1
    assert conf_res.json()["items"][0]["attendee"]["full_name"] == "Guest One"

    # Pagination bounds, empty result, and authorization
    page_res = await client.get(
        "/api/v1/admin/registrations?page=1&page_size=1", headers=admin_headers
    )
    assert page_res.status_code == 200
    assert len(page_res.json()["items"]) == 1
    assert page_res.json()["total_pages"] == 2

    empty_res = await client.get(
        f"/api/v1/admin/registrations?event_id={uuid.uuid4()}", headers=admin_headers
    )
    assert empty_res.status_code == 200
    assert empty_res.json()["total"] == 0
    assert empty_res.json()["total_pages"] == 0

    assert (
        await client.get("/api/v1/admin/registrations", headers=att1_headers)
    ).status_code == 403
    assert (
        await client.get("/api/v1/admin/registrations?page_size=101", headers=admin_headers)
    ).status_code == 422


@pytest.mark.anyio
async def test_admin_user_update_validation_and_role_change(
    client: AsyncClient,
    db_session: Session,
) -> None:
    _admin, admin_headers = _create_user(
        db_session, email="v-admin@example.com", role=UserRole.ADMIN
    )
    att, _ = _create_user(
        db_session, email="v-att@example.com", full_name="Val Attendee", role=UserRole.ATTENDEE
    )

    # Empty body, invalid role, extra field rejected
    assert (
        await client.patch(
            f"/api/v1/admin/users/{att.id}", json={}, headers=admin_headers
        )
    ).status_code == 422
    assert (
        await client.patch(
            f"/api/v1/admin/users/{att.id}", json={"role": "SUPERADMIN"}, headers=admin_headers
        )
    ).status_code == 422
    assert (
        await client.patch(
            f"/api/v1/admin/users/{att.id}",
            json={"is_active": False, "password_hash": "x"},
            headers=admin_headers,
        )
    ).status_code == 422

    # Missing user returns 404
    assert (
        await client.patch(
            f"/api/v1/admin/users/{uuid.uuid4()}",
            json={"is_active": False},
            headers=admin_headers,
        )
    ).status_code == 404

    # Valid role change succeeds and response never exposes password hash
    role_res = await client.patch(
        f"/api/v1/admin/users/{att.id}", json={"role": "ORGANIZER"}, headers=admin_headers
    )
    assert role_res.status_code == 200
    assert role_res.json()["role"] == "ORGANIZER"
    assert "password_hash" not in role_res.json()

    # Non-admin cannot patch users
    _att2, att_headers = _create_user(db_session, email="v-att2@example.com")
    assert (
        await client.patch(
            f"/api/v1/admin/users/{att.id}", json={"is_active": False}, headers=att_headers
        )
    ).status_code == 403


@pytest.mark.anyio
async def test_admin_users_pagination_empty_and_bounds(
    client: AsyncClient,
    db_session: Session,
) -> None:
    _admin, admin_headers = _create_user(
        db_session, email="p-admin@example.com", role=UserRole.ADMIN
    )
    for idx in range(4):
        _create_user(
            db_session,
            email=f"p-user{idx}@example.com",
            full_name=f"Paged User {idx}",
        )

    res = await client.get("/api/v1/admin/users?page=1&page_size=2", headers=admin_headers)
    assert res.status_code == 200
    body = res.json()
    assert body["total"] == 5
    assert body["total_pages"] == 3
    assert len(body["items"]) == 2

    last = await client.get("/api/v1/admin/users?page=3&page_size=2", headers=admin_headers)
    assert len(last.json()["items"]) == 1

    empty = await client.get(
        "/api/v1/admin/users?search=no-such-user", headers=admin_headers
    )
    assert empty.status_code == 200
    assert empty.json()["total"] == 0
    assert empty.json()["total_pages"] == 0

    assert (
        await client.get("/api/v1/admin/users?page=0", headers=admin_headers)
    ).status_code == 422
    assert (
        await client.get("/api/v1/admin/users?page_size=101", headers=admin_headers)
    ).status_code == 422


@pytest.mark.anyio
async def test_events_manage_pagination_search_sort_and_empty(
    client: AsyncClient,
    db_session: Session,
) -> None:
    _admin, admin_headers = _create_user(
        db_session, email="e-admin@example.com", role=UserRole.ADMIN
    )
    org, _ = _create_user(db_session, email="e-org@example.com", role=UserRole.ORGANIZER)
    _create_event(
        db_session, org, title="Alpha Summit", status=EventStatus.COMPLETED, days_ahead=-3
    )
    _create_event(db_session, org, title="Beta Forum", status=EventStatus.DRAFT, days_ahead=2)
    _create_event(db_session, org, title="Gamma Expo", status=EventStatus.PUBLISHED, days_ahead=9)

    paged = await client.get(
        "/api/v1/events/manage?page=1&page_size=2&sort_by=date&sort_order=asc",
        headers=admin_headers,
    )
    assert paged.status_code == 200
    assert paged.json()["total"] == 3
    assert paged.json()["total_pages"] == 2
    assert paged.json()["items"][0]["title"] == "Alpha Summit"

    searched = await client.get(
        "/api/v1/events/manage?search=gamma", headers=admin_headers
    )
    assert searched.json()["total"] == 1
    assert searched.json()["items"][0]["title"] == "Gamma Expo"

    completed = await client.get(
        "/api/v1/events/manage?status=COMPLETED", headers=admin_headers
    )
    assert completed.json()["total"] == 1

    empty = await client.get(
        "/api/v1/events/manage?search=nothing-here", headers=admin_headers
    )
    assert empty.status_code == 200
    assert empty.json()["total"] == 0
    assert empty.json()["total_pages"] == 0

    assert (
        await client.get("/api/v1/events/manage?status=INVALID", headers=admin_headers)
    ).status_code == 422
    assert (
        await client.get("/api/v1/events/manage?page_size=101", headers=admin_headers)
    ).status_code == 422

    # Public discovery still only returns PUBLISHED events
    public = await client.get("/api/v1/events/")
    assert public.status_code == 200
    assert public.json()["total"] == 1
    assert public.json()["items"][0]["title"] == "Gamma Expo"


@pytest.mark.anyio
async def test_admin_category_crud_and_assigned_delete_guard(
    client: AsyncClient,
    db_session: Session,
) -> None:
    _admin, admin_headers = _create_user(
        db_session, email="c-admin@example.com", role=UserRole.ADMIN
    )
    org, org_headers = _create_user(
        db_session, email="c-org@example.com", role=UserRole.ORGANIZER
    )

    # Organizer cannot create categories
    assert (
        await client.post(
            "/api/v1/categories/", json={"name": "Workshop"}, headers=org_headers
        )
    ).status_code == 403

    created = await client.post(
        "/api/v1/categories/",
        json={"name": "  Workshop  ", "description": "Hands-on sessions"},
        headers=admin_headers,
    )
    assert created.status_code == 201
    category = created.json()
    assert category["name"] == "workshop"

    # Duplicate name (normalized) rejected
    assert (
        await client.post(
            "/api/v1/categories/", json={"name": "WORKSHOP"}, headers=admin_headers
        )
    ).status_code == 409

    # Public list includes category
    listed = await client.get("/api/v1/categories/")
    assert any(c["id"] == category["id"] for c in listed.json())

    # Update and duplicate update conflict
    other = await client.post(
        "/api/v1/categories/", json={"name": "Meetup"}, headers=admin_headers
    )
    assert other.status_code == 201
    updated = await client.patch(
        f"/api/v1/categories/{category['id']}",
        json={"description": "Updated description"},
        headers=admin_headers,
    )
    assert updated.status_code == 200
    assert updated.json()["description"] == "Updated description"
    assert (
        await client.patch(
            f"/api/v1/categories/{category['id']}",
            json={"name": "meetup"},
            headers=admin_headers,
        )
    ).status_code == 409
    assert (
        await client.patch(
            f"/api/v1/categories/{uuid.uuid4()}",
            json={"name": "ghost"},
            headers=admin_headers,
        )
    ).status_code == 404

    # Assigned category cannot be deleted
    evt = _create_event(db_session, org, title="Category Event", status=EventStatus.DRAFT)
    db_session.add(
        EventCategoryLink(event_id=evt.id, category_id=uuid.UUID(category["id"]))
    )
    db_session.commit()
    blocked = await client.delete(
        f"/api/v1/categories/{category['id']}", headers=admin_headers
    )
    assert blocked.status_code == 409
    assert db_session.get(EventCategory, uuid.UUID(category["id"])) is not None

    # Removing assignment permits deletion
    link = db_session.execute(
        select(EventCategoryLink).where(
            EventCategoryLink.category_id == uuid.UUID(category["id"])
        )
    ).scalar_one()
    db_session.delete(link)
    db_session.commit()
    deleted = await client.delete(
        f"/api/v1/categories/{category['id']}", headers=admin_headers
    )
    assert deleted.status_code == 204
    assert (
        await client.delete(f"/api/v1/categories/{category['id']}", headers=admin_headers)
    ).status_code == 404
