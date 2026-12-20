from __future__ import annotations

import pytest
from fastapi.testclient import TestClient
from platform_core.db import Database
from venturelab_api.main import create_app
from venturelab_api.settings import Settings


def _settings(database_url: str = "postgresql://venturelab_api:x@127.0.0.1:1/postgres") -> Settings:
    return Settings(
        supabase_url="https://test-project.supabase.co",
        database_url=database_url,
        cors_allowed_origins="http://localhost:3000",
        app_env="test",
    )


class _OfflineDatabase(Database):
    """A Database that never connects, for tests that must not touch Postgres."""

    async def open(self) -> None:
        return None

    async def close(self) -> None:
        return None

    async def ping(self) -> bool:
        return False


@pytest.fixture
def offline_client(token_verifier) -> TestClient:
    app = create_app(
        _settings(),
        token_verifier=token_verifier,
        database=_OfflineDatabase("postgresql://x@127.0.0.1:1/x"),
    )
    with TestClient(app) as client:
        yield client


def test_health_needs_no_dependencies(offline_client: TestClient) -> None:
    response = offline_client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.headers["x-request-id"]


def test_readiness_reports_an_unreachable_database(offline_client: TestClient) -> None:
    assert offline_client.get("/health/ready").status_code == 503


def test_me_requires_a_session(offline_client: TestClient) -> None:
    response = offline_client.get("/v1/me")
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "not_authenticated"
    assert response.headers["www-authenticate"] == "Bearer"


def test_me_rejects_an_invalid_session(offline_client: TestClient) -> None:
    response = offline_client.get("/v1/me", headers={"Authorization": "Bearer nope"})
    assert response.status_code == 401


def test_cors_allows_only_configured_origins(offline_client: TestClient) -> None:
    allowed = offline_client.options(
        "/v1/me",
        headers={"Origin": "http://localhost:3000", "Access-Control-Request-Method": "GET"},
    )
    denied = offline_client.options(
        "/v1/me",
        headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"},
    )
    assert allowed.headers.get("access-control-allow-origin") == "http://localhost:3000"
    assert "access-control-allow-origin" not in denied.headers


@pytest.mark.db
def test_me_returns_only_the_callers_account(token_verifier, make_token, create_user) -> None:
    import os

    alice = create_user("alice@example.test", "Alice Moyo")
    create_user("bob@example.test", "Bob")
    app = create_app(_settings(os.environ["TEST_API_DATABASE_URL"]), token_verifier=token_verifier)

    with TestClient(app) as client:
        response = client.get(
            "/v1/me",
            headers={"Authorization": f"Bearer {make_token(alice, email='alice@example.test')}"},
        )

    assert response.status_code == 200
    body = response.json()
    assert body["id"] == str(alice)
    assert body["full_name"] == "Alice Moyo"
    assert body["email"] == "alice@example.test"
    assert [(o["name"], o["role"], o["is_personal"]) for o in body["organizations"]] == [
        ("Alice Moyo's workspace", "owner", True)
    ]
