"""Ventures and their versioned briefs.

Every query runs as the signed-in user (`Database.as_user`). Row Level Security
decides what is visible and changeable; this module adds input validation and
turns "nothing changed" into a clear 404 or 403.
"""

from __future__ import annotations

import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Query, Response, status
from platform_core.auth import CurrentUser
from platform_core.db import DatabaseDep, UserConnection
from platform_core.errors import AppError, Forbidden, NotFound
from psycopg import sql
from psycopg.types.json import Jsonb

from venturelab_api.models import (
    Brief,
    BriefCreate,
    Venture,
    VentureCreate,
    VentureStatus,
    VentureSummary,
    VentureUpdate,
)

router = APIRouter(tags=["ventures"])

CORE_BRIEF_FIELDS = (
    "problem",
    "solution",
    "target_customers",
    "value_proposition",
    "revenue_model",
)

_COMPLETENESS = " + ".join(f"(b.{f} is not null)::int" for f in CORE_BRIEF_FIELDS)

_SUMMARY_SELECT = f"""
select v.id, v.organization_id, v.name, v.tagline, v.industry, v.country_code,
       v.currency_code, v.stage, v.status, v.created_at, v.updated_at,
       v.created_by, v.description, v.target_markets, v.startup_capital,
       b.version as brief_version,
       coalesce(({_COMPLETENESS}) * 100 / {len(CORE_BRIEF_FIELDS)}, 0) as brief_completeness,
       (select count(*) from venturelab.venture_tasks t
         where t.venture_id = v.id and t.status in ('todo', 'in_progress', 'blocked'))::int
         as open_tasks,
       private.is_org_editor(v.organization_id) as can_edit,
       private.is_org_admin(v.organization_id)
         or (v.created_by = auth.uid() and private.is_org_editor(v.organization_id))
         as can_delete
from venturelab.ventures v
left join lateral (
  select * from venturelab.venture_briefs b
  where b.venture_id = v.id order by b.version desc limit 1
) b on true
"""  # noqa: S608  (only constant column names are interpolated)

_BRIEF_COLUMNS = (
    "id, venture_id, version, problem, solution, target_customers, value_proposition, "
    "revenue_model, competitors_known, founder_context, key_assumptions, change_note, "
    "created_by, created_at"
)


async def _personal_org(conn: UserConnection) -> uuid.UUID:
    cur = await conn.execute(
        "select id from public.organizations where is_personal and created_by = auth.uid()"
    )
    row = await cur.fetchone()
    if row is None:
        raise NotFound("Workspace not found")
    org_id: uuid.UUID = row["id"]
    return org_id


async def _insert_brief(
    conn: UserConnection, venture_id: uuid.UUID, fields: dict[str, Any]
) -> dict[str, Any]:
    if "key_assumptions" in fields:
        fields["key_assumptions"] = Jsonb(fields["key_assumptions"])
    columns = ["venture_id", *fields.keys()]
    query = sql.SQL("insert into venturelab.venture_briefs ({}) values ({}) returning {}").format(
        sql.SQL(", ").join(map(sql.Identifier, columns)),
        sql.SQL(", ").join(sql.Placeholder() * len(columns)),
        sql.SQL(_BRIEF_COLUMNS),
    )
    cur = await conn.execute(query, [venture_id, *fields.values()])
    row = await cur.fetchone()
    assert row is not None
    return row


async def load_venture(conn: UserConnection, venture_id: uuid.UUID) -> Venture:
    cur = await conn.execute(f"{_SUMMARY_SELECT} where v.id = %s", (venture_id,))
    row = await cur.fetchone()
    if row is None:
        raise NotFound("Venture not found")
    cur = await conn.execute(
        f"select {_BRIEF_COLUMNS} from venturelab.venture_briefs "  # noqa: S608
        "where venture_id = %s order by version desc limit 1",
        (venture_id,),
    )
    brief = await cur.fetchone()
    return Venture.model_validate({**row, "current_brief": brief})


@router.get("/ventures")
async def list_ventures(
    user: CurrentUser,
    database: DatabaseDep,
    organization_id: uuid.UUID | None = None,
    status_filter: Annotated[VentureStatus | None, Query(alias="status")] = None,
) -> list[VentureSummary]:
    conditions = []
    params: list[Any] = []
    if organization_id is not None:
        conditions.append("v.organization_id = %s")
        params.append(organization_id)
    if status_filter is not None:
        conditions.append("v.status = %s")
        params.append(status_filter.value)
    where = f" where {' and '.join(conditions)}" if conditions else ""
    async with database.as_user(user) as conn:
        cur = await conn.execute(f"{_SUMMARY_SELECT}{where} order by v.updated_at desc", params)
        rows = await cur.fetchall()
    return [VentureSummary.model_validate(row) for row in rows]


@router.post("/ventures", status_code=status.HTTP_201_CREATED)
async def create_venture(body: VentureCreate, user: CurrentUser, database: DatabaseDep) -> Venture:
    data = body.model_dump(exclude={"brief"})
    brief = body.brief.model_dump(exclude_none=True) if body.brief else None
    async with database.as_user(user) as conn:
        if data["organization_id"] is None:
            data["organization_id"] = await _personal_org(conn)
        data["stage"] = data["stage"].value
        columns = list(data.keys())
        query = sql.SQL("insert into venturelab.ventures ({}) values ({}) returning id").format(
            sql.SQL(", ").join(map(sql.Identifier, columns)),
            sql.SQL(", ").join(sql.Placeholder() * len(columns)),
        )
        cur = await conn.execute(query, list(data.values()))
        row = await cur.fetchone()
        assert row is not None
        if brief:
            await _insert_brief(conn, row["id"], brief)
        return await load_venture(conn, row["id"])


@router.get("/ventures/{venture_id}")
async def get_venture(venture_id: uuid.UUID, user: CurrentUser, database: DatabaseDep) -> Venture:
    async with database.as_user(user) as conn:
        return await load_venture(conn, venture_id)


@router.patch("/ventures/{venture_id}")
async def update_venture(
    venture_id: uuid.UUID, body: VentureUpdate, user: CurrentUser, database: DatabaseDep
) -> Venture:
    changes = body.model_dump(exclude_unset=True)
    for required in ("name", "currency_code", "stage", "status", "target_markets"):
        if required in changes and changes[required] is None:
            raise AppError(422, "invalid_input", f"{required} cannot be empty")
    changes = {k: (v.value if hasattr(v, "value") else v) for k, v in changes.items()}
    async with database.as_user(user) as conn:
        if changes:
            query = sql.SQL("update venturelab.ventures set {} where id = %s returning id").format(
                sql.SQL(", ").join(
                    sql.SQL("{} = {}").format(sql.Identifier(k), sql.Placeholder()) for k in changes
                )
            )
            cur = await conn.execute(query, [*changes.values(), venture_id])
            if await cur.fetchone() is None:
                await load_venture(conn, venture_id)  # 404 if not visible
                raise Forbidden("You can view this venture but not edit it")
        return await load_venture(conn, venture_id)


@router.delete("/ventures/{venture_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_venture(
    venture_id: uuid.UUID, user: CurrentUser, database: DatabaseDep
) -> Response:
    async with database.as_user(user) as conn:
        cur = await conn.execute(
            "delete from venturelab.ventures where id = %s returning id", (venture_id,)
        )
        if await cur.fetchone() is None:
            await load_venture(conn, venture_id)
            raise Forbidden("You can't delete this venture")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/ventures/{venture_id}/briefs")
async def list_briefs(
    venture_id: uuid.UUID, user: CurrentUser, database: DatabaseDep
) -> list[Brief]:
    async with database.as_user(user) as conn:
        await load_venture(conn, venture_id)
        cur = await conn.execute(
            f"select {_BRIEF_COLUMNS} from venturelab.venture_briefs "  # noqa: S608
            "where venture_id = %s order by version desc",
            (venture_id,),
        )
        rows = await cur.fetchall()
    return [Brief.model_validate(row) for row in rows]


@router.post("/ventures/{venture_id}/briefs", status_code=status.HTTP_201_CREATED)
async def create_brief(
    venture_id: uuid.UUID, body: BriefCreate, user: CurrentUser, database: DatabaseDep
) -> Brief:
    async with database.as_user(user) as conn:
        venture = await load_venture(conn, venture_id)
        if not venture.can_edit:
            raise Forbidden("You can view this venture but not edit it")
        row = await _insert_brief(conn, venture_id, body.model_dump())
    return Brief.model_validate(row)
