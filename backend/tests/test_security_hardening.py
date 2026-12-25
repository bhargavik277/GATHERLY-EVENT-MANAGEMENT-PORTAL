"""Stage 13 tests for rate limiting, production config, CORS, and error handling."""

from collections.abc import Generator

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.core.config import (
    ConfigurationError,
    Settings,
    validate_runtime_configuration,
)
from app.core.rate_limit import rate_limiter
from app.core.security import hash_password
from app.db.session import get_db
from app.main import app
from app.models.enums import UserRole
from app.models.user import User


@pytest.fixture(autouse=True)
def _override_db(db_session: Session) -> Generator[None, None, None]:
    def _get_test_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = _get_test_db
    rate_limiter.reset()
    try:
        yield
    finally:
        rate_limiter.reset()
        app.dependency_overrides.pop(get_db, None)


def _create_user(db: Session, email: str, password: str = "StrongPass123!") -> User:
    user = User(
        full_name="Rate Limit User",
        email=email,
        password_hash=hash_password(password),
        role=UserRole.ATTENDEE,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def _valid_production_settings(**overrides) -> Settings:
    values = {
        "app_env": "production",
        "jwt_secret_key": "a4f9c2e7b8d1e6f3a0c5b7d9e2f4a6c8b0d3e5f7",
        "cors_origins": "https://gatherly.example.com",
        "allowed_hosts": "gatherly-api.onrender.com",
        "database_url": (
            "postgresql+psycopg://gatherly_user:StrongProdPass123"
            "@dpg-example.internal:5432/gatherly_prod_db"
        ),
        "rate_limit_enabled": True,
    }
    values.update(overrides)
    return Settings(_env_file=None, **values)


def test_development_defaults_are_valid() -> None:
    config = Settings(_env_file=None)
    validate_runtime_configuration(config)


def test_valid_production_configuration_passes() -> None:
    validate_runtime_configuration(_valid_production_settings())


@pytest.mark.parametrize(
    ("overrides", "message"),
    [
        ({"jwt_secret_key": "replace-with-a-long-random-secret-key"}, "JWT_SECRET_KEY"),
        ({"jwt_secret_key": "short-secret"}, "JWT_SECRET_KEY"),
        ({"cors_origins": "*"}, "Wildcard"),
        ({"cors_origins": "http://gatherly.example.com"}, "https"),
        ({"cors_origins": "https://localhost:5173"}, "local development"),
        ({"cors_origins": ""}, "CORS_ORIGINS"),
        ({"allowed_hosts": "*"}, "ALLOWED_HOSTS"),
        ({"allowed_hosts": ""}, "ALLOWED_HOSTS"),
        ({"database_url": "sqlite:///./gatherly.db"}, "PostgreSQL"),
        (
            {
                "database_url": (
                    "postgresql+psycopg://USER:PASSWORD@HOST:5432/gatherly_prod_db"
                )
            },
            "connection settings",
        ),
        (
            {
                "database_url": (
                    "postgresql+psycopg://u:p@localhost:5432/gatherly_prod_db"
                )
            },
            "connection settings",
        ),
        (
            {
                "database_url": (
                    "postgresql+psycopg://u:p@db.internal:5432/inkspire_db"
                )
            },
            "gatherly_",
        ),
        ({"rate_limit_enabled": False}, "RATE_LIMIT_ENABLED"),
    ],
)
def test_unsafe_production_configuration_fails_closed(
    overrides: dict[str, object], message: str
) -> None:
    config = _valid_production_settings(**overrides)
    with pytest.raises(ConfigurationError, match=message):
        validate_runtime_configuration(config)


def test_wildcard_cors_rejected_in_development() -> None:
    config = Settings(_env_file=None, cors_origins="*")
    with pytest.raises(ConfigurationError, match="Wildcard"):
        validate_runtime_configuration(config)


@pytest.mark.anyio
async def test_login_rate_limit_returns_429_with_retry_after(
    client: AsyncClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _create_user(db_session, email="ratelimit@example.com")
    monkeypatch.setattr("app.core.config.settings.rate_limit_login", 2)
    monkeypatch.setattr("app.core.config.settings.rate_limit_login_window_seconds", 60)

    payload = {"email": "ratelimit@example.com", "password": "WrongPass123!"}
    first = await client.post("/api/v1/auth/login", json=payload)
    second = await client.post("/api/v1/auth/login", json=payload)
    third = await client.post("/api/v1/auth/login", json=payload)

    assert first.status_code == 401
    assert second.status_code == 401
    assert third.status_code == 429
    assert third.json()["detail"] == "Too many requests. Please try again later."
    assert third.headers["x-ratelimit-limit"] == "2"
    assert third.headers["x-ratelimit-remaining"] == "0"
    assert int(third.headers["retry-after"]) >= 1


@pytest.mark.anyio
async def test_register_rate_limit_blocks_excess_signups(
    client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr("app.core.config.settings.rate_limit_register", 1)
    monkeypatch.setattr("app.core.config.settings.rate_limit_register_window_seconds", 3600)

    first_payload = {
        "full_name": "First Signup",
        "email": "signup-one@example.com",
        "password": "StrongPass123!",
    }
    second_payload = {
        "full_name": "Second Signup",
        "email": "signup-two@example.com",
        "password": "StrongPass123!",
    }
    first = await client.post("/api/v1/auth/register", json=first_payload)
    second = await client.post("/api/v1/auth/register", json=second_payload)

    assert first.status_code == 201
    assert second.status_code == 429


@pytest.mark.anyio
async def test_public_event_discovery_is_rate_limited(
    client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr("app.core.config.settings.rate_limit_discovery", 2)
    monkeypatch.setattr("app.core.config.settings.rate_limit_discovery_window_seconds", 60)

    first = await client.get("/api/v1/events/")
    second = await client.get("/api/v1/events/")
    third = await client.get("/api/v1/events/")

    assert first.status_code == 200
    assert second.status_code == 200
    assert third.status_code == 429


@pytest.mark.anyio
async def test_registration_booking_endpoint_is_rate_limited(
    client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr("app.core.config.settings.rate_limit_booking", 1)
    monkeypatch.setattr("app.core.config.settings.rate_limit_booking_window_seconds", 60)

    first = await client.post(
        "/api/v1/registrations/",
        json={"event_id": "00000000-0000-0000-0000-000000000000"},
    )
    second = await client.post(
        "/api/v1/registrations/",
        json={"event_id": "00000000-0000-0000-0000-000000000000"},
    )

    assert first.status_code == 401
    assert second.status_code == 429


@pytest.mark.anyio
async def test_untrusted_host_header_is_rejected(client: AsyncClient) -> None:
    response = await client.get("/api/v1/health", headers={"host": "evil.example"})
    assert response.status_code == 400


@pytest.mark.anyio
async def test_configured_cors_origin_is_allowed_and_unknown_origin_is_not(
    client: AsyncClient,
) -> None:
    allowed = await client.get(
        "/api/v1/health", headers={"Origin": "http://localhost:5173"}
    )
    assert allowed.status_code == 200
    assert allowed.headers["access-control-allow-origin"] == "http://localhost:5173"

    denied = await client.get(
        "/api/v1/health", headers={"Origin": "https://evil.example"}
    )
    assert denied.status_code == 200
    assert "access-control-allow-origin" not in denied.headers


@pytest.mark.anyio
async def test_database_failure_returns_safe_json_without_internal_details(
    db_session: Session,
) -> None:
    rate_limiter.reset()

    def _failing_db() -> Generator[Session, None, None]:
        raise OperationalError(
            "SELECT secret_column FROM hidden_table", {"secret": "value"}, Exception("down")
        )
        yield db_session  # pragma: no cover

    app.dependency_overrides[get_db] = _failing_db
    transport = ASGITransport(app=app, raise_app_exceptions=False)
    try:
        async with AsyncClient(transport=transport, base_url="http://testserver") as client:
            response = await client.get("/api/v1/events/")
    finally:
        app.dependency_overrides.pop(get_db, None)

    assert response.status_code == 503
    body = response.json()
    assert body == {
        "detail": "Database service is temporarily unavailable. Please try again later."
    }
    assert "SELECT" not in str(body)
    assert "Traceback" not in str(body)
