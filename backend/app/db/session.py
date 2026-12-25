"""Lazy SQLAlchemy 2.x engine, session factory, and database safety guards.

Engines are created lazily so importing the app or running health checks never
opens a database connection. Test URLs are validated with a fail-closed guard
so automated tests can never target a development or unrelated database.
"""

from collections.abc import Generator
from functools import lru_cache

from sqlalchemy import Engine, create_engine, event
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import (
    EXPECTED_DEMO_DB_NAME,
    EXPECTED_DEV_DB_NAME,
    EXPECTED_TEST_DB_NAME,
    settings,
    validate_production_database_url,
)


class UnsafeDatabaseError(RuntimeError):
    """Raised when a database URL fails Gatherly environment safety checks."""


def _extract_database_identity(url_str: str) -> tuple[str, str]:
    """Parse driver name and database name without exposing credentials."""
    try:
        parsed = make_url(url_str)
    except Exception as exc:
        raise UnsafeDatabaseError("Invalid database URL format.") from exc
    return parsed.get_backend_name(), (parsed.database or "").strip()


def validate_development_database_url(url_str: str) -> None:
    """Validate that a PostgreSQL development URL targets gatherly_dev_db."""
    backend, db_name = _extract_database_identity(url_str)
    if backend != "postgresql":
        raise UnsafeDatabaseError(
            "Development database backend must be PostgreSQL."
        )
    if db_name != EXPECTED_DEV_DB_NAME:
        raise UnsafeDatabaseError(
            f"Refusing to use non-Gatherly development database '{db_name or '<empty>'}'. "
            f"Expected '{EXPECTED_DEV_DB_NAME}'."
        )


def validate_demo_database_url(url_str: str) -> None:
    """Fail-closed guard ensuring demo operations target gatherly_demo_db only."""
    backend, db_name = _extract_database_identity(url_str)
    if backend != "postgresql":
        raise UnsafeDatabaseError(
            "Demo database backend must be PostgreSQL."
        )
    if db_name != EXPECTED_DEMO_DB_NAME:
        raise UnsafeDatabaseError(
            f"Refusing to use non-Gatherly demo database '{db_name or '<empty>'}'. "
            f"Expected '{EXPECTED_DEMO_DB_NAME}'."
        )


def validate_test_database_url(url_str: str, *, allow_sqlite_memory: bool = True) -> None:
    """Fail-closed guard preventing tests from connecting to non-test databases."""
    backend, db_name = _extract_database_identity(url_str)

    if backend == "sqlite":
        if allow_sqlite_memory and db_name in {"", ":memory:"}:
            return
        raise UnsafeDatabaseError(
            "SQLite test databases are only permitted in isolated in-memory mode."
        )

    if backend != "postgresql":
        raise UnsafeDatabaseError(
            f"Unsupported test database backend '{backend}'."
        )

    if db_name != EXPECTED_TEST_DB_NAME:
        raise UnsafeDatabaseError(
            f"Refusing to run automated tests against database '{db_name or '<empty>'}'. "
            f"Expected dedicated test database '{EXPECTED_TEST_DB_NAME}'."
        )


def configure_sqlite_foreign_keys(engine: Engine) -> None:
    """Enable SQLite PRAGMA foreign_keys enforcement on every connection."""
    if engine.dialect.name != "sqlite":
        return

    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, _connection_record) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


@lru_cache
def get_engine() -> Engine:
    """Create and cache the lazy SQLAlchemy engine from configured DATABASE_URL."""
    if settings.is_production:
        validate_production_database_url(settings.database_url)
        return create_engine(
            settings.database_url,
            pool_pre_ping=True,
            future=True,
            pool_size=settings.db_pool_size,
            max_overflow=settings.db_max_overflow,
            pool_recycle=settings.db_pool_recycle_seconds,
            pool_timeout=settings.db_pool_timeout_seconds,
            connect_args={"connect_timeout": 5},
        )
    validate_development_database_url(settings.database_url)
    return create_engine(settings.database_url, pool_pre_ping=True, future=True)


def create_test_engine(url_str: str | None = None) -> Engine:
    """Create an isolated test engine after passing the fail-closed identity guard."""
    target_url = url_str if url_str is not None else settings.test_database_url
    validate_test_database_url(target_url, allow_sqlite_memory=True)
    if target_url.startswith("sqlite"):
        engine = create_engine(
            target_url,
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
            future=True,
        )
    else:
        engine = create_engine(target_url, pool_pre_ping=True, future=True)
    configure_sqlite_foreign_keys(engine)
    return engine


def get_session_factory() -> sessionmaker[Session]:
    """Return a sessionmaker bound to the configured lazy engine."""
    return sessionmaker(
        bind=get_engine(),
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
    )


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a database session per request."""
    session_local = get_session_factory()
    db = session_local()
    try:
        yield db
    finally:
        db.close()
