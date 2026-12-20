"""Database access that always runs as the signed-in user.

The API connects with its own role (for VentureLab: `venturelab_api`), which has
no privileges of its own. `Database.as_user()` opens a transaction, switches to
the `authenticated` role and passes the verified JWT claims to Postgres, so Row
Level Security applies to every statement. A query run outside `as_user()` is
refused by the database: the code fails closed.

Privileged access that bypasses RLS is deliberately not offered here.
"""

from __future__ import annotations

import json
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends, Request
from psycopg import AsyncConnection
from psycopg.rows import DictRow, dict_row
from psycopg_pool import AsyncConnectionPool

from platform_core.auth import AuthenticatedUser

_SWITCH_TO_USER = """
select set_config('role', 'authenticated', true),
       set_config('request.jwt.claims', %(claims)s, true),
       set_config('request.jwt.claim.sub', %(sub)s, true)
"""

UserConnection = AsyncConnection[DictRow]


class Database:
    def __init__(self, dsn: str, *, max_size: int = 10) -> None:
        self._pool: AsyncConnectionPool[UserConnection] = AsyncConnectionPool(
            dsn,
            min_size=1,
            max_size=max_size,
            open=False,
            # prepare_threshold=None keeps this working behind a transaction pooler.
            kwargs={"row_factory": dict_row, "prepare_threshold": None, "autocommit": True},
            connection_class=AsyncConnection[DictRow],
        )

    async def open(self) -> None:
        await self._pool.open(wait=True, timeout=10)

    async def close(self) -> None:
        await self._pool.close()

    @asynccontextmanager
    async def as_user(self, user: AuthenticatedUser) -> AsyncIterator[UserConnection]:
        """A connection inside one transaction, with the rights of `user` and nothing more."""
        async with self._pool.connection() as conn, conn.transaction():
            await conn.execute(
                _SWITCH_TO_USER,
                {"claims": json.dumps(user.claims), "sub": str(user.id)},
            )
            yield conn

    async def ping(self) -> bool:
        """Readiness check. Runs as the API role itself and reads no data."""
        async with self._pool.connection() as conn:
            cur = await conn.execute("select 1 as ok")
            row = await cur.fetchone()
            return row is not None and row["ok"] == 1


def get_database(request: Request) -> Database:
    database: Database = request.app.state.database
    return database


DatabaseDep = Annotated[Database, Depends(get_database)]
