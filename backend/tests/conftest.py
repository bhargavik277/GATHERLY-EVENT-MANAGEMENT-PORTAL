"""Shared pytest fixtures for Gatherly backend tests."""

from collections.abc import AsyncGenerator, Generator

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.rate_limit import rate_limiter
from app.db.base import Base, import_all_models
from app.db.session import create_test_engine
from app.main import app


@pytest.fixture
async def client() -> AsyncGenerator[AsyncClient, None]:
    """Provide an async HTTPX client wired directly to the FastAPI app."""
    rate_limiter.reset()
    transport = ASGITransport(app=app)
    try:
        async with AsyncClient(transport=transport, base_url="http://testserver") as async_client:
            yield async_client
    finally:
        rate_limiter.reset()


@pytest.fixture
def test_engine() -> Generator[Engine, None, None]:
    """Provide an isolated in-memory SQLite engine with foreign keys enabled."""
    import_all_models()
    engine = create_test_engine("sqlite:///:memory:")
    Base.metadata.create_all(bind=engine)
    try:
        yield engine
    finally:
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture
def db_session(test_engine: Engine) -> Generator[Session, None, None]:
    """Provide a clean SQLAlchemy session bound to the isolated test engine."""
    testing_session_local = sessionmaker(
        bind=test_engine,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
    )
    session = testing_session_local()
    try:
        yield session
    finally:
        session.rollback()
        session.close()
