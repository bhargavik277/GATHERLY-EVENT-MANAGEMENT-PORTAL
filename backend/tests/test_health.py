"""Tests for the FastAPI root and health endpoints."""

import pytest
from httpx import AsyncClient


@pytest.mark.anyio
async def test_health_endpoint_returns_ok(client: AsyncClient) -> None:
    response = await client.get("/api/v1/health")
    assert response.status_code == 200

    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["service"] == "Gatherly API"
    assert "version" in payload
    assert "environment" in payload
    assert "timestamp" in payload


@pytest.mark.anyio
async def test_root_endpoint_returns_metadata(client: AsyncClient) -> None:
    response = await client.get("/")
    assert response.status_code == 200

    payload = response.json()
    assert payload["service"] == "Gatherly API"
    assert payload["health"] == "/api/v1/health"
    assert payload["docs"] == "/docs"
