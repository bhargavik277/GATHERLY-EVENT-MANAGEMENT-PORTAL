"""Comprehensive tests for authentication, JWT security, and RBAC dependencies."""

from collections.abc import Generator
from datetime import UTC, datetime, timedelta
from typing import Annotated

import jwt
import pytest
from fastapi import Depends, FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy.orm import Session

from app.api.dependencies.auth import require_roles
from app.core.config import settings
from app.core.security import (
    InvalidTokenError,
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.db.session import get_db
from app.main import app
from app.models.enums import UserRole
from app.models.user import User

TEST_JWT_SECRET = "test-only-jwt-secret-key-with-sufficient-entropy-0123456789"


@pytest.fixture(autouse=True)
def _override_db_and_jwt_secret(
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> Generator[None, None, None]:
    """Isolate auth tests to in-memory SQLite and a dedicated test JWT secret."""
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


def _create_user_in_db(
    db_session: Session,
    *,
    email: str,
    password: str = "StrongPass123!",
    full_name: str = "Test User",
    role: UserRole = UserRole.ATTENDEE,
    is_active: bool = True,
) -> User:
    user = User(
        full_name=full_name,
        email=email,
        password_hash=hash_password(password),
        role=role,
        is_active=is_active,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


# --- Password hashing security tests ---


def test_argon2id_hashing_and_verification() -> None:
    plaintext = "SuperSecurePass!99"
    hashed = hash_password(plaintext)

    assert hashed != plaintext
    assert hashed.startswith("$argon2id$")
    assert verify_password(plaintext, hashed) is True
    assert verify_password("WrongPassword!99", hashed) is False
    assert verify_password(plaintext, "not-a-valid-hash") is False


# --- Registration tests ---


@pytest.mark.anyio
async def test_register_success_normalizes_email_and_hides_password_hash(
    client: AsyncClient,
) -> None:
    response = await client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "  Taylor Morgan  ",
            "email": "  Taylor.Morgan@Example.COM ",
            "password": "StrongPassword123!",
        },
    )
    assert response.status_code == 201
    data = response.json()

    assert data["token_type"] == "bearer"
    assert isinstance(data["access_token"], str)
    assert data["expires_in"] == 1800

    user = data["user"]
    assert user["full_name"] == "Taylor Morgan"
    assert user["email"] == "taylor.morgan@example.com"
    assert user["role"] == "ATTENDEE"
    assert user["is_active"] is True
    assert "password_hash" not in user
    assert "password" not in user


@pytest.mark.anyio
async def test_register_duplicate_email_rejected(client: AsyncClient) -> None:
    payload = {
        "full_name": "First User",
        "email": "unique@example.com",
        "password": "StrongPassword123!",
    }
    first = await client.post("/api/v1/auth/register", json=payload)
    assert first.status_code == 201

    duplicate = await client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Second User",
            "email": "  UNIQUE@EXAMPLE.COM ",
            "password": "AnotherStrongPassword123!",
        },
    )
    assert duplicate.status_code == 409


@pytest.mark.anyio
@pytest.mark.parametrize(
    "bad_email",
    ["not-an-email", "missing-domain@", "@missing-local.com", "a@b"],
)
async def test_register_invalid_email_rejected(client: AsyncClient, bad_email: str) -> None:
    response = await client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Valid Name",
            "email": bad_email,
            "password": "StrongPassword123!",
        },
    )
    assert response.status_code == 422


@pytest.mark.anyio
async def test_register_weak_password_rejected(client: AsyncClient) -> None:
    response = await client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Valid Name",
            "email": "weak@example.com",
            "password": "short",
        },
    )
    assert response.status_code == 422


@pytest.mark.anyio
@pytest.mark.parametrize("attempted_role", ["ADMIN", "ORGANIZER", "ATTENDEE"])
async def test_register_rejects_role_field_preventing_escalation(
    client: AsyncClient,
    attempted_role: str,
) -> None:
    response = await client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Escalation Attempt",
            "email": f"esc_{attempted_role.lower()}@example.com",
            "password": "StrongPassword123!",
            "role": attempted_role,
        },
    )
    assert response.status_code == 422


# --- Login tests ---


@pytest.mark.anyio
async def test_login_success_case_insensitive_email(
    client: AsyncClient,
    db_session: Session,
) -> None:
    _create_user_in_db(db_session, email="case@example.com", password="CorrectPassword!1")

    response = await client.post(
        "/api/v1/auth/login",
        json={"email": "  CASE@Example.COM ", "password": "CorrectPassword!1"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == "case@example.com"
    assert "password_hash" not in data["user"]


@pytest.mark.anyio
async def test_login_generic_error_for_wrong_password_and_unknown_email(
    client: AsyncClient,
    db_session: Session,
) -> None:
    _create_user_in_db(db_session, email="real@example.com", password="CorrectPassword!1")

    wrong_pw = await client.post(
        "/api/v1/auth/login",
        json={"email": "real@example.com", "password": "WrongPassword!1"},
    )
    unknown = await client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@example.com", "password": "WrongPassword!1"},
    )

    assert wrong_pw.status_code == 401
    assert unknown.status_code == 401
    assert wrong_pw.json()["detail"] == unknown.json()["detail"]


@pytest.mark.anyio
async def test_login_inactive_account_rejected(
    client: AsyncClient,
    db_session: Session,
) -> None:
    _create_user_in_db(
        db_session,
        email="inactive@example.com",
        password="CorrectPassword!1",
        is_active=False,
    )

    response = await client.post(
        "/api/v1/auth/login",
        json={"email": "inactive@example.com", "password": "CorrectPassword!1"},
    )
    assert response.status_code == 403


# --- JWT validation tests ---


def test_jwt_create_and_decode_valid_token(db_session: Session) -> None:
    user = _create_user_in_db(db_session, email="jwt@example.com")
    token, expires_in = create_access_token(user_id=user.id, role=user.role)
    assert expires_in == 1800

    claims = decode_access_token(token)
    assert claims["sub"] == str(user.id)
    assert claims["type"] == "access"
    assert claims["role"] == "ATTENDEE"
    assert "iat" in claims
    assert "exp" in claims


def test_jwt_expired_token_rejected(db_session: Session) -> None:
    user = _create_user_in_db(db_session, email="expired@example.com")
    token, _ = create_access_token(
        user_id=user.id,
        role=user.role,
        expires_delta=timedelta(seconds=-10),
    )
    with pytest.raises(InvalidTokenError):
        decode_access_token(token)


def test_jwt_invalid_signature_rejected(db_session: Session) -> None:
    user = _create_user_in_db(db_session, email="sig@example.com")
    now = datetime.now(UTC)
    forged = jwt.encode(
        {
            "sub": str(user.id),
            "iat": int(now.timestamp()),
            "exp": int((now + timedelta(minutes=30)).timestamp()),
            "type": "access",
        },
        "completely-different-signing-secret-key",
        algorithm="HS256",
    )
    with pytest.raises(InvalidTokenError):
        decode_access_token(forged)


def test_jwt_malformed_and_missing_claims_rejected(db_session: Session) -> None:
    with pytest.raises(InvalidTokenError):
        decode_access_token("not.a.valid.jwt")

    user = _create_user_in_db(db_session, email="claims@example.com")
    now = datetime.now(UTC)
    missing_type = jwt.encode(
        {
            "sub": str(user.id),
            "iat": int(now.timestamp()),
            "exp": int((now + timedelta(minutes=30)).timestamp()),
        },
        TEST_JWT_SECRET,
        algorithm="HS256",
    )
    with pytest.raises(InvalidTokenError):
        decode_access_token(missing_type)

    wrong_type = jwt.encode(
        {
            "sub": str(user.id),
            "iat": int(now.timestamp()),
            "exp": int((now + timedelta(minutes=30)).timestamp()),
            "type": "refresh",
        },
        TEST_JWT_SECRET,
        algorithm="HS256",
    )
    with pytest.raises(InvalidTokenError):
        decode_access_token(wrong_type)


# --- Protected route & RBAC tests ---


@pytest.mark.anyio
async def test_me_requires_authentication(client: AsyncClient) -> None:
    response = await client.get("/api/v1/auth/me")
    assert response.status_code == 401


@pytest.mark.anyio
async def test_me_returns_authenticated_user_and_rejects_inactive(
    client: AsyncClient,
    db_session: Session,
) -> None:
    user = _create_user_in_db(db_session, email="me@example.com", role=UserRole.ORGANIZER)
    token, _ = create_access_token(user_id=user.id, role=user.role)

    ok = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert ok.status_code == 200
    body = ok.json()
    assert body["id"] == str(user.id)
    assert body["role"] == "ORGANIZER"
    assert "password_hash" not in body

    # Deactivate user after token issuance — token must now be rejected.
    user.is_active = False
    db_session.commit()

    revoked = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert revoked.status_code == 401


@pytest.mark.anyio
async def test_require_roles_distinguishes_admin_organizer_attendee(
    db_session: Session,
) -> None:
    probe_app = FastAPI()

    def _get_test_db() -> Generator[Session, None, None]:
        yield db_session

    probe_app.dependency_overrides[get_db] = _get_test_db

    @probe_app.get("/admin-only")
    def admin_only(
        _user: Annotated[User, Depends(require_roles(UserRole.ADMIN))],
    ) -> dict[str, str]:
        return {"ok": "admin"}

    @probe_app.get("/organizer-or-admin")
    def organizer_or_admin(
        _user: Annotated[User, Depends(require_roles(UserRole.ORGANIZER, UserRole.ADMIN))],
    ) -> dict[str, str]:
        return {"ok": "staff"}

    admin = _create_user_in_db(db_session, email="rbac-admin@example.com", role=UserRole.ADMIN)
    organizer = _create_user_in_db(
        db_session, email="rbac-org@example.com", role=UserRole.ORGANIZER
    )
    attendee = _create_user_in_db(
        db_session, email="rbac-att@example.com", role=UserRole.ATTENDEE
    )

    admin_token, _ = create_access_token(user_id=admin.id, role=admin.role)
    org_token, _ = create_access_token(user_id=organizer.id, role=organizer.role)
    att_token, _ = create_access_token(user_id=attendee.id, role=attendee.role)

    transport = ASGITransport(app=probe_app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as probe_client:
        assert (await probe_client.get("/admin-only")).status_code == 401
        assert (
            await probe_client.get(
                "/admin-only", headers={"Authorization": f"Bearer {admin_token}"}
            )
        ).status_code == 200
        assert (
            await probe_client.get(
                "/admin-only", headers={"Authorization": f"Bearer {org_token}"}
            )
        ).status_code == 403
        assert (
            await probe_client.get(
                "/admin-only", headers={"Authorization": f"Bearer {att_token}"}
            )
        ).status_code == 403

        assert (
            await probe_client.get(
                "/organizer-or-admin", headers={"Authorization": f"Bearer {org_token}"}
            )
        ).status_code == 200
        assert (
            await probe_client.get(
                "/organizer-or-admin", headers={"Authorization": f"Bearer {admin_token}"}
            )
        ).status_code == 200
        assert (
            await probe_client.get(
                "/organizer-or-admin", headers={"Authorization": f"Bearer {att_token}"}
            )
        ).status_code == 403


@pytest.mark.anyio
async def test_openapi_documents_auth_endpoints_and_bearer_scheme(client: AsyncClient) -> None:
    response = await client.get("/openapi.json")
    assert response.status_code == 200
    spec = response.json()

    assert "/api/v1/auth/register" in spec["paths"]
    assert "/api/v1/auth/login" in spec["paths"]
    assert "/api/v1/auth/me" in spec["paths"]
    assert "HTTPBearer" in spec["components"]["securitySchemes"]
