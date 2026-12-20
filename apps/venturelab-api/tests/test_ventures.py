"""End-to-end API tests for ventures, briefs, tasks and the dashboard.

These go through HTTP, token verification and the real database with RLS.
"""

from __future__ import annotations

import os
import uuid
from collections.abc import Callable, Iterator

import psycopg
import pytest
from fastapi.testclient import TestClient
from venturelab_api.main import create_app
from venturelab_api.settings import Settings

pytestmark = pytest.mark.db

Client = Callable[[uuid.UUID], TestClient]


@pytest.fixture
def client_for(token_verifier, make_token) -> Iterator[Client]:
    settings = Settings(
        supabase_url="https://test-project.supabase.co",
        database_url=os.environ["TEST_API_DATABASE_URL"],
        app_env="test",
    )
    app = create_app(settings, token_verifier=token_verifier)
    with TestClient(app) as base:

        def _for(user_id: uuid.UUID) -> TestClient:
            base.headers["Authorization"] = f"Bearer {make_token(user_id)}"
            return base

        yield _for


def _add_member(org_owner: uuid.UUID, member: uuid.UUID, role: str) -> None:
    with psycopg.connect(os.environ["TEST_ADMIN_DATABASE_URL"], autocommit=True) as conn:
        conn.execute(
            "insert into public.organization_members (organization_id, user_id, role) "
            "select id, %s, %s from public.organizations where created_by = %s and is_personal",
            (member, role, org_owner),
        )


def test_create_and_read_a_venture(client_for: Client, create_user) -> None:
    alice = create_user("alice@example.test", "Alice")
    api = client_for(alice)

    created = api.post(
        "/v1/ventures",
        json={
            "name": "  Solar kiosks  ",
            "industry": "Energy",
            "country_code": "zw",
            "currency_code": "usd",
            "startup_capital": "2500.00",
            "brief": {"problem": "Shops lose stock in power cuts", "solution": ""},
        },
    )
    assert created.status_code == 201, created.text
    venture = created.json()
    assert venture["name"] == "Solar kiosks"
    assert venture["country_code"] == "ZW"
    assert venture["currency_code"] == "USD"
    assert venture["stage"] == "idea"
    assert venture["can_edit"] is True and venture["can_delete"] is True
    assert venture["current_brief"]["version"] == 1
    assert venture["current_brief"]["solution"] is None
    assert venture["brief_completeness"] == 20

    listed = api.get("/v1/ventures").json()
    assert [v["name"] for v in listed] == ["Solar kiosks"]
    assert api.get(f"/v1/ventures/{venture['id']}").status_code == 200


def test_validation_errors_are_clear(client_for: Client, create_user) -> None:
    api = client_for(create_user("alice@example.test"))
    response = api.post("/v1/ventures", json={"name": "", "currency_code": "dollars"})
    assert response.status_code == 422
    fields = {f["field"] for f in response.json()["error"]["fields"]}
    assert {"name", "currency_code"} <= fields

    unknown = api.post("/v1/ventures", json={"name": "x", "created_by": str(uuid.uuid4())})
    assert unknown.status_code == 422


def test_other_users_cannot_see_or_change_a_venture(client_for: Client, create_user) -> None:
    alice = create_user("alice@example.test")
    bob = create_user("bob@example.test")
    venture_id = client_for(alice).post("/v1/ventures", json={"name": "Private idea"}).json()["id"]

    api = client_for(bob)
    assert api.get("/v1/ventures").json() == []
    assert api.get(f"/v1/ventures/{venture_id}").status_code == 404
    assert api.patch(f"/v1/ventures/{venture_id}", json={"name": "x"}).status_code == 404
    assert api.delete(f"/v1/ventures/{venture_id}").status_code == 404
    assert api.get(f"/v1/ventures/{venture_id}/briefs").status_code == 404
    assert api.post(f"/v1/ventures/{venture_id}/tasks", json={"title": "x"}).status_code == 404


def test_bob_cannot_create_a_venture_in_alices_workspace(client_for: Client, create_user) -> None:
    alice = create_user("alice@example.test")
    bob = create_user("bob@example.test")
    alice_org = client_for(alice).get("/v1/me").json()["organizations"][0]["id"]
    response = client_for(bob).post(
        "/v1/ventures", json={"name": "Sneaky", "organization_id": alice_org}
    )
    assert response.status_code == 403


def test_viewers_read_but_cannot_change(client_for: Client, create_user) -> None:
    alice = create_user("alice@example.test")
    carol = create_user("carol@example.test")
    venture_id = client_for(alice).post("/v1/ventures", json={"name": "Shared"}).json()["id"]
    _add_member(alice, carol, "viewer")

    api = client_for(carol)
    venture = api.get(f"/v1/ventures/{venture_id}").json()
    assert venture["can_edit"] is False and venture["can_delete"] is False
    assert api.patch(f"/v1/ventures/{venture_id}", json={"name": "x"}).status_code == 403
    assert api.delete(f"/v1/ventures/{venture_id}").status_code == 403
    assert api.post(f"/v1/ventures/{venture_id}/briefs", json={}).status_code == 403
    assert api.post(f"/v1/ventures/{venture_id}/tasks", json={"title": "x"}).status_code == 403


def test_updates_and_brief_history(client_for: Client, create_user) -> None:
    api = client_for(create_user("alice@example.test"))
    venture_id = api.post("/v1/ventures", json={"name": "Kiosks", "tagline": "Power"}).json()["id"]

    updated = api.patch(
        f"/v1/ventures/{venture_id}", json={"stage": "research", "tagline": None}
    ).json()
    assert updated["stage"] == "research"
    assert updated["tagline"] is None
    assert updated["name"] == "Kiosks"
    assert api.patch(f"/v1/ventures/{venture_id}", json={"name": None}).status_code == 422

    for problem in ("First take", "Sharper problem statement"):
        response = api.post(f"/v1/ventures/{venture_id}/briefs", json={"problem": problem})
        assert response.status_code == 201
    history = api.get(f"/v1/ventures/{venture_id}/briefs").json()
    assert [(b["version"], b["problem"]) for b in history] == [
        (2, "Sharper problem statement"),
        (1, "First take"),
    ]
    assert api.get(f"/v1/ventures/{venture_id}").json()["current_brief"]["version"] == 2


def test_tasks_lifecycle(client_for: Client, create_user) -> None:
    alice = create_user("alice@example.test")
    bob = create_user("bob@example.test")
    api = client_for(alice)
    venture_id = api.post("/v1/ventures", json={"name": "Kiosks"}).json()["id"]

    task = api.post(
        f"/v1/ventures/{venture_id}/tasks", json={"title": "Interview shop owners"}
    ).json()
    assert task["status"] == "todo" and task["completed_at"] is None

    done = api.patch(f"/v1/tasks/{task['id']}", json={"status": "done"}).json()
    assert done["completed_at"] is not None

    not_member = api.patch(f"/v1/tasks/{task['id']}", json={"assignee_id": str(bob)})
    assert not_member.status_code == 422

    assert client_for(bob).delete(f"/v1/tasks/{task['id']}").status_code == 404
    assert client_for(alice).delete(f"/v1/tasks/{task['id']}").status_code == 204
    assert client_for(alice).get(f"/v1/ventures/{venture_id}/tasks").json() == []


def test_dashboard(client_for: Client, create_user) -> None:
    api = client_for(create_user("alice@example.test"))
    empty = api.get("/v1/dashboard").json()
    assert empty["total_ventures"] == 0
    assert empty["completed_assessments"] is None
    assert empty["next_steps"] == []

    venture_id = api.post(
        "/v1/ventures", json={"name": "Kiosks", "brief": {"problem": "Power cuts"}}
    ).json()["id"]
    api.post(f"/v1/ventures/{venture_id}/tasks", json={"title": "Call suppliers"})
    api.post(
        f"/v1/ventures/{venture_id}/tasks",
        json={"title": "Old task", "due_date": "2020-01-01"},
    )

    dashboard = api.get("/v1/dashboard").json()
    assert dashboard["total_ventures"] == 1
    assert dashboard["ventures_in_development"] == 1
    assert dashboard["ventures_by_stage"] == {"idea": 1}
    assert dashboard["open_tasks"] == 2
    assert dashboard["overdue_tasks"] == 1
    assert dashboard["next_steps"][0]["action"] == "Identify your customers"
    assert dashboard["recent_activity"][0]["kind"] == "venture_created"
