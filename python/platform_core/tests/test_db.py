"""The database access layer runs every query as the signed-in user, and nothing else."""

from __future__ import annotations

import psycopg
import pytest
from platform_core.auth import AuthenticatedUser

pytestmark = pytest.mark.db


def _user(user_id) -> AuthenticatedUser:
    return AuthenticatedUser(
        id=user_id, email=None, claims={"sub": str(user_id), "role": "authenticated"}
    )


async def test_queries_see_only_the_callers_rows(database, create_user) -> None:
    alice = create_user("alice@example.test", "Alice")
    create_user("bob@example.test", "Bob")

    async with database.as_user(_user(alice)) as conn:
        cur = await conn.execute("select id from public.profiles")
        rows = await cur.fetchall()
        cur = await conn.execute("select current_user as role, auth.uid() as uid")
        session = await cur.fetchone()

    assert [row["id"] for row in rows] == [alice]
    assert session == {"role": "authenticated", "uid": alice}


async def test_the_api_role_alone_cannot_read_data(database) -> None:
    # Outside as_user() the connection runs as venturelab_api, which owns nothing.
    async with database._pool.connection() as conn:
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            await conn.execute("select * from venturelab.ventures")
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            await conn.execute("select * from public.profiles")


async def test_user_context_does_not_leak_into_the_next_request(database, create_user) -> None:
    alice = create_user("alice@example.test")
    async with database.as_user(_user(alice)):
        pass
    async with database._pool.connection() as conn:
        cur = await conn.execute(
            "select current_user as role, "
            "nullif(current_setting('request.jwt.claims', true), '') as claims"
        )
        row = await cur.fetchone()
    assert row == {"role": "venturelab_api", "claims": None}


async def test_ping_works_without_a_user(database) -> None:
    assert await database.ping() is True
