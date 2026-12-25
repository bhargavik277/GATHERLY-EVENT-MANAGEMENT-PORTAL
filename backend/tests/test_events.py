"""Comprehensive tests for Stage 4: events, lifecycle, categories, and images."""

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
from app.models.enums import EventStatus, RegistrationStatus, UserRole
from app.models.event import Event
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


def _future_event_payload(**overrides) -> dict:
    start = datetime.now(UTC) + timedelta(days=14)
    end = start + timedelta(hours=4)
    deadline = start - timedelta(days=1)
    payload = {
        "title": "Gatherly Architecture Summit",
        "description": "Deep dive into modern event platforms and scalable APIs.",
        "venue": "Grand Hall A",
        "city": "Seattle",
        "start_datetime": start.isoformat(),
        "end_datetime": end.isoformat(),
        "registration_deadline": deadline.isoformat(),
        "total_capacity": 120,
        "category_ids": [],
    }
    payload.update(overrides)
    return payload


# --- Category management tests ---


@pytest.mark.anyio
async def test_category_crud_permissions_and_normalization(
    client: AsyncClient,
    db_session: Session,
) -> None:
    _admin, admin_headers = _create_user(
        db_session, email="cat-admin@example.com", role=UserRole.ADMIN
    )
    _org, org_headers = _create_user(
        db_session, email="cat-org@example.com", role=UserRole.ORGANIZER
    )
    _att, att_headers = _create_user(
        db_session, email="cat-att@example.com", role=UserRole.ATTENDEE
    )

    # Non-admins cannot create
    assert (
        await client.post(
            "/api/v1/categories/",
            json={"name": "Conference"},
            headers=org_headers,
        )
    ).status_code == 403
    assert (
        await client.post(
            "/api/v1/categories/",
            json={"name": "Conference"},
            headers=att_headers,
        )
    ).status_code == 403
    assert (
        await client.post("/api/v1/categories/", json={"name": "Conference"})
    ).status_code == 401

    # Admin creates and normalizes
    created = await client.post(
        "/api/v1/categories/",
        json={"name": "  Tech   Summit  ", "description": "Engineering conferences"},
        headers=admin_headers,
    )
    assert created.status_code == 201
    cat_data = created.json()
    assert cat_data["name"] == "tech summit"
    cat_id = cat_data["id"]

    # Duplicate normalized name rejected
    dup = await client.post(
        "/api/v1/categories/",
        json={"name": "TECH SUMMIT"},
        headers=admin_headers,
    )
    assert dup.status_code == 409

    # Public listing works
    public_list = await client.get("/api/v1/categories/")
    assert public_list.status_code == 200
    assert any(c["id"] == cat_id for c in public_list.json())

    # Admin updates category
    updated = await client.patch(
        f"/api/v1/categories/{cat_id}",
        json={"name": "  Software   Summits  "},
        headers=admin_headers,
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "software summits"

    # Organizer cannot delete
    assert (
        await client.delete(f"/api/v1/categories/{cat_id}", headers=org_headers)
    ).status_code == 403

    # Admin deletes unassigned category
    deleted = await client.delete(f"/api/v1/categories/{cat_id}", headers=admin_headers)
    assert deleted.status_code == 204


@pytest.mark.anyio
async def test_assigned_category_cannot_be_deleted(
    client: AsyncClient,
    db_session: Session,
) -> None:
    _admin, admin_headers = _create_user(
        db_session, email="cat-del-admin@example.com", role=UserRole.ADMIN
    )
    _org, org_headers = _create_user(
        db_session, email="cat-del-org@example.com", role=UserRole.ORGANIZER
    )

    cat = await client.post(
        "/api/v1/categories/",
        json={"name": "Workshop"},
        headers=admin_headers,
    )
    cat_id = cat.json()["id"]

    evt = await client.post(
        "/api/v1/events/",
        json=_future_event_payload(category_ids=[cat_id]),
        headers=org_headers,
    )
    assert evt.status_code == 201

    conflict = await client.delete(f"/api/v1/categories/{cat_id}", headers=admin_headers)
    assert conflict.status_code == 409


# --- Event creation tests ---


@pytest.mark.anyio
async def test_event_creation_roles_and_ownership(
    client: AsyncClient,
    db_session: Session,
) -> None:
    admin, admin_headers = _create_user(
        db_session, email="evt-admin@example.com", role=UserRole.ADMIN
    )
    org1, org1_headers = _create_user(
        db_session, email="evt-org1@example.com", role=UserRole.ORGANIZER
    )
    org2, _org2_headers = _create_user(
        db_session, email="evt-org2@example.com", role=UserRole.ORGANIZER
    )
    _att, att_headers = _create_user(
        db_session, email="evt-att@example.com", role=UserRole.ATTENDEE
    )

    # Unauthenticated & attendee rejected
    assert (
        await client.post("/api/v1/events/", json=_future_event_payload())
    ).status_code == 401
    assert (
        await client.post("/api/v1/events/", json=_future_event_payload(), headers=att_headers)
    ).status_code == 403

    # Organizer creates draft owned by self
    r1 = await client.post(
        "/api/v1/events/",
        json=_future_event_payload(),
        headers=org1_headers,
    )
    assert r1.status_code == 201
    d1 = r1.json()
    assert d1["status"] == "DRAFT"
    assert d1["organizer"]["id"] == str(org1.id)
    assert "email" not in d1["organizer"]

    # Organizer cannot spoof another organizer_id
    spoof = await client.post(
        "/api/v1/events/",
        json=_future_event_payload(organizer_id=str(org2.id)),
        headers=org1_headers,
    )
    assert spoof.status_code == 403

    # Admin creates event and gets unique auto-suffixed slug on matching title
    r2 = await client.post(
        "/api/v1/events/",
        json=_future_event_payload(organizer_id=str(org2.id)),
        headers=admin_headers,
    )
    assert r2.status_code == 201
    d2 = r2.json()
    assert d2["organizer"]["id"] == str(org2.id)
    assert d2["slug"] != d1["slug"]

    # Explicit duplicate slug returns 409
    dup_slug = await client.post(
        "/api/v1/events/",
        json=_future_event_payload(slug=d1["slug"]),
        headers=admin_headers,
    )
    assert dup_slug.status_code == 409
    assert admin.id is not None


@pytest.mark.anyio
async def test_event_creation_validation_errors(
    client: AsyncClient,
    db_session: Session,
) -> None:
    _org, org_headers = _create_user(
        db_session, email="val-org@example.com", role=UserRole.ORGANIZER
    )

    # Nonexistent category
    bad_cat = await client.post(
        "/api/v1/events/",
        json=_future_event_payload(category_ids=[str(uuid.uuid4())]),
        headers=org_headers,
    )
    assert bad_cat.status_code == 400

    # Zero capacity
    bad_cap = await client.post(
        "/api/v1/events/",
        json=_future_event_payload(total_capacity=0),
        headers=org_headers,
    )
    assert bad_cap.status_code == 422

    # End before start
    start = datetime.now(UTC) + timedelta(days=10)
    bad_dates = await client.post(
        "/api/v1/events/",
        json=_future_event_payload(
            start_datetime=start.isoformat(),
            end_datetime=(start - timedelta(hours=1)).isoformat(),
            registration_deadline=(start - timedelta(days=1)).isoformat(),
        ),
        headers=org_headers,
    )
    assert bad_dates.status_code == 422


# --- Event listing, filtering, pagination, and visibility tests ---


@pytest.mark.anyio
async def test_event_listing_filters_and_draft_visibility(
    client: AsyncClient,
    db_session: Session,
) -> None:
    _admin, admin_headers = _create_user(
        db_session, email="list-admin@example.com", role=UserRole.ADMIN
    )
    _org, org_headers = _create_user(
        db_session, email="list-org@example.com", role=UserRole.ORGANIZER
    )
    _other, other_headers = _create_user(
        db_session, email="list-other@example.com", role=UserRole.ORGANIZER
    )

    cat_res = await client.post(
        "/api/v1/categories/", json={"name": "Design"}, headers=admin_headers
    )
    cat_id = cat_res.json()["id"]

    # Draft event
    draft_res = await client.post(
        "/api/v1/events/",
        json=_future_event_payload(title="Private Draft Event", city="Austin"),
        headers=org_headers,
    )
    draft_id = draft_res.json()["id"]

    # Published event 1
    pub1 = await client.post(
        "/api/v1/events/",
        json=_future_event_payload(
            title="Design Systems Live",
            city="Seattle",
            category_ids=[cat_id],
        ),
        headers=org_headers,
    )
    pub1_id = pub1.json()["id"]
    assert (
        await client.post(f"/api/v1/events/{pub1_id}/publish", headers=org_headers)
    ).status_code == 200

    # Published then cancelled event
    canc = await client.post(
        "/api/v1/events/",
        json=_future_event_payload(title="Cancelled Meetup", city="Seattle"),
        headers=org_headers,
    )
    canc_id = canc.json()["id"]
    await client.post(f"/api/v1/events/{canc_id}/publish", headers=org_headers)
    await client.post(f"/api/v1/events/{canc_id}/cancel", headers=org_headers)

    # Public list shows only published events
    public_res = await client.get("/api/v1/events/")
    assert public_res.status_code == 200
    body = public_res.json()
    assert body["total"] == 1
    assert body["items"][0]["id"] == pub1_id

    # Filters: city, category, keyword
    assert (await client.get("/api/v1/events/?city=seattle")).json()["total"] == 1
    assert (await client.get("/api/v1/events/?city=chicago")).json()["total"] == 0
    assert (await client.get("/api/v1/events/?category=DESIGN")).json()["total"] == 1
    assert (await client.get("/api/v1/events/?search=systems")).json()["total"] == 1
    assert (await client.get("/api/v1/events/?search=nonexistent")).json()["total"] == 0

    # Pagination
    paged = await client.get("/api/v1/events/?page=1&page_size=1")
    assert paged.status_code == 200
    assert paged.json()["total_pages"] == 1

    # Draft visibility: hidden from public & other organizer, visible to owner & admin
    assert (await client.get(f"/api/v1/events/{draft_id}")).status_code == 404
    assert (
        await client.get(f"/api/v1/events/{draft_id}", headers=other_headers)
    ).status_code == 404
    assert (
        await client.get(f"/api/v1/events/{draft_id}", headers=org_headers)
    ).status_code == 200
    assert (
        await client.get(f"/api/v1/events/{draft_id}", headers=admin_headers)
    ).status_code == 200


# --- Ownership, update, capacity integrity, and delete protection tests ---


@pytest.mark.anyio
async def test_event_update_ownership_and_delete_protection(
    client: AsyncClient,
    db_session: Session,
) -> None:
    _admin, admin_headers = _create_user(
        db_session, email="upd-admin@example.com", role=UserRole.ADMIN
    )
    _org, org_headers = _create_user(
        db_session, email="upd-org@example.com", role=UserRole.ORGANIZER
    )
    _other, other_headers = _create_user(
        db_session, email="upd-other@example.com", role=UserRole.ORGANIZER
    )
    att, att_headers = _create_user(
        db_session, email="upd-att@example.com", role=UserRole.ATTENDEE
    )

    evt_res = await client.post(
        "/api/v1/events/",
        json=_future_event_payload(total_capacity=5),
        headers=org_headers,
    )
    event_id = evt_res.json()["id"]

    # Non-owner & attendee cannot update
    assert (
        await client.patch(
            f"/api/v1/events/{event_id}",
            json={"title": "Hijacked Title"},
            headers=other_headers,
        )
    ).status_code == 403
    assert (
        await client.patch(
            f"/api/v1/events/{event_id}",
            json={"title": "Attendee Title"},
            headers=att_headers,
        )
    ).status_code == 403

    # Owner updates
    upd = await client.patch(
        f"/api/v1/events/{event_id}",
        json={"title": "Updated Summit Title"},
        headers=org_headers,
    )
    assert upd.status_code == 200
    assert upd.json()["title"] == "Updated Summit Title"

    # Admin updates
    admin_upd = await client.patch(
        f"/api/v1/events/{event_id}",
        json={"city": "Portland"},
        headers=admin_headers,
    )
    assert admin_upd.status_code == 200
    assert admin_upd.json()["city"] == "Portland"

    # Add 2 confirmed registrations directly in isolated test DB
    att2, _ = _create_user(db_session, email="upd-att2@example.com", role=UserRole.ATTENDEE)
    db_session.add_all(
        [
            EventRegistration(
                event_id=uuid.UUID(event_id),
                attendee_id=att.id,
                status=RegistrationStatus.CONFIRMED,
            ),
            EventRegistration(
                event_id=uuid.UUID(event_id),
                attendee_id=att2.id,
                status=RegistrationStatus.CONFIRMED,
            ),
        ]
    )
    db_session.commit()

    # Cannot shrink capacity below confirmed registrations
    shrink = await client.patch(
        f"/api/v1/events/{event_id}",
        json={"total_capacity": 1},
        headers=org_headers,
    )
    assert shrink.status_code == 409

    # Cannot delete event with registrations
    del_blocked = await client.delete(f"/api/v1/events/{event_id}", headers=org_headers)
    assert del_blocked.status_code == 409

    # Can delete a separate event with zero registrations
    empty_evt = await client.post(
        "/api/v1/events/",
        json=_future_event_payload(title="Disposable Draft"),
        headers=org_headers,
    )
    assert (
        await client.delete(
            f"/api/v1/events/{empty_evt.json()['id']}", headers=org_headers
        )
    ).status_code == 204


# --- Lifecycle transition tests ---


@pytest.mark.anyio
async def test_event_lifecycle_transitions(
    client: AsyncClient,
    db_session: Session,
) -> None:
    _org, org_headers = _create_user(
        db_session, email="life-org@example.com", role=UserRole.ORGANIZER
    )

    evt_res = await client.post(
        "/api/v1/events/",
        json=_future_event_payload(),
        headers=org_headers,
    )
    event_id = evt_res.json()["id"]

    # Draft -> Published -> Cancelled
    pub = await client.post(f"/api/v1/events/{event_id}/publish", headers=org_headers)
    assert pub.status_code == 200
    assert pub.json()["status"] == "PUBLISHED"

    # Re-publish fails
    assert (
        await client.post(f"/api/v1/events/{event_id}/publish", headers=org_headers)
    ).status_code == 409

    canc = await client.post(f"/api/v1/events/{event_id}/cancel", headers=org_headers)
    assert canc.status_code == 200
    assert canc.json()["status"] == "CANCELLED"

    # Cancelled cannot be republished or re-cancelled
    assert (
        await client.post(f"/api/v1/events/{event_id}/publish", headers=org_headers)
    ).status_code == 409
    assert (
        await client.post(f"/api/v1/events/{event_id}/cancel", headers=org_headers)
    ).status_code == 409

    # Past event cannot be newly published
    past_start = datetime.now(UTC) - timedelta(days=2)
    past_evt = await client.post(
        "/api/v1/events/",
        json=_future_event_payload(
            title="Past Event",
            start_datetime=past_start.isoformat(),
            end_datetime=(past_start + timedelta(hours=3)).isoformat(),
            registration_deadline=(past_start - timedelta(days=1)).isoformat(),
        ),
        headers=org_headers,
    )
    assert past_evt.status_code == 201
    past_pub = await client.post(
        f"/api/v1/events/{past_evt.json()['id']}/publish", headers=org_headers
    )
    assert past_pub.status_code == 400

    # Completed event cannot be cancelled or republished
    comp_evt = await client.post(
        "/api/v1/events/",
        json=_future_event_payload(title="Completed Event"),
        headers=org_headers,
    )
    comp_id = comp_evt.json()["id"]
    db_event = db_session.get(Event, uuid.UUID(comp_id))
    assert db_event is not None
    db_event.status = EventStatus.COMPLETED
    db_session.commit()

    assert (
        await client.post(f"/api/v1/events/{comp_id}/publish", headers=org_headers)
    ).status_code == 409
    assert (
        await client.post(f"/api/v1/events/{comp_id}/cancel", headers=org_headers)
    ).status_code == 409


# --- Event image management tests ---


@pytest.mark.anyio
async def test_event_image_management(
    client: AsyncClient,
    db_session: Session,
) -> None:
    _org, org_headers = _create_user(
        db_session, email="img-org@example.com", role=UserRole.ORGANIZER
    )
    _other, other_headers = _create_user(
        db_session, email="img-other@example.com", role=UserRole.ORGANIZER
    )

    evt_res = await client.post(
        "/api/v1/events/",
        json=_future_event_payload(),
        headers=org_headers,
    )
    event_id = evt_res.json()["id"]

    # Non-owner rejected
    assert (
        await client.post(
            f"/api/v1/events/{event_id}/images",
            json={
                "image_url": "https://cdn.example.com/a.jpg",
                "alt_text": "Stage view",
                "display_order": 0,
            },
            headers=other_headers,
        )
    ).status_code == 403

    # Invalid URL & short alt text rejected
    assert (
        await client.post(
            f"/api/v1/events/{event_id}/images",
            json={
                "image_url": "ftp://cdn.example.com/a.jpg",
                "alt_text": "Stage view",
                "display_order": 0,
            },
            headers=org_headers,
        )
    ).status_code == 422
    assert (
        await client.post(
            f"/api/v1/events/{event_id}/images",
            json={
                "image_url": "https://cdn.example.com/a.jpg",
                "alt_text": " ",
                "display_order": 0,
            },
            headers=org_headers,
        )
    ).status_code == 422

    # Owner adds image at order 0
    img1 = await client.post(
        f"/api/v1/events/{event_id}/images",
        json={
            "image_url": "https://cdn.example.com/cover.jpg",
            "alt_text": "Main hall keynote",
            "display_order": 0,
        },
        headers=org_headers,
    )
    assert img1.status_code == 201
    img1_id = img1.json()["id"]

    # Duplicate display_order rejected
    dup_order = await client.post(
        f"/api/v1/events/{event_id}/images",
        json={
            "image_url": "https://cdn.example.com/other.jpg",
            "alt_text": "Second view",
            "display_order": 0,
        },
        headers=org_headers,
    )
    assert dup_order.status_code == 409

    # Update alt_text and display_order
    upd = await client.patch(
        f"/api/v1/events/{event_id}/images/{img1_id}",
        json={"alt_text": "Updated keynote alt text", "display_order": 1},
        headers=org_headers,
    )
    assert upd.status_code == 200
    assert upd.json()["alt_text"] == "Updated keynote alt text"
    assert upd.json()["display_order"] == 1

    # Delete image
    deleted = await client.delete(
        f"/api/v1/events/{event_id}/images/{img1_id}",
        headers=org_headers,
    )
    assert deleted.status_code == 204
