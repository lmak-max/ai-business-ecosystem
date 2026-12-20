"""Tasks: the next steps for a venture."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Response, status
from platform_core.auth import CurrentUser
from platform_core.db import DatabaseDep, UserConnection
from platform_core.errors import AppError, Forbidden, NotFound
from psycopg import sql

from venturelab_api.models import Task, TaskCreate, TaskUpdate
from venturelab_api.routes.ventures import load_venture

router = APIRouter(tags=["tasks"])

_TASK_COLUMNS = (
    "id, venture_id, title, description, status, priority, assignee_id, due_date, "
    "completed_at, created_at, updated_at"
)


def _plain(values: dict[str, object]) -> dict[str, object]:
    return {k: (v.value if hasattr(v, "value") else v) for k, v in values.items()}


async def _load_task(conn: UserConnection, task_id: uuid.UUID) -> Task:
    cur = await conn.execute(
        f"select {_TASK_COLUMNS} from venturelab.venture_tasks where id = %s",  # noqa: S608
        (task_id,),
    )
    row = await cur.fetchone()
    if row is None:
        raise NotFound("Task not found")
    return Task.model_validate(row)


@router.get("/ventures/{venture_id}/tasks")
async def list_tasks(venture_id: uuid.UUID, user: CurrentUser, database: DatabaseDep) -> list[Task]:
    async with database.as_user(user) as conn:
        await load_venture(conn, venture_id)
        cur = await conn.execute(
            f"select {_TASK_COLUMNS} from venturelab.venture_tasks "  # noqa: S608
            "where venture_id = %s "
            "order by (status in ('done', 'cancelled')), sort_order, "
            "due_date nulls last, created_at",
            (venture_id,),
        )
        rows = await cur.fetchall()
    return [Task.model_validate(row) for row in rows]


@router.post("/ventures/{venture_id}/tasks", status_code=status.HTTP_201_CREATED)
async def create_task(
    venture_id: uuid.UUID, body: TaskCreate, user: CurrentUser, database: DatabaseDep
) -> Task:
    data = {"venture_id": venture_id, **_plain(body.model_dump())}
    async with database.as_user(user) as conn:
        venture = await load_venture(conn, venture_id)
        if not venture.can_edit:
            raise Forbidden("You can view this venture but not edit it")
        query = sql.SQL(
            "insert into venturelab.venture_tasks ({}) values ({}) returning id"
        ).format(
            sql.SQL(", ").join(map(sql.Identifier, data)),
            sql.SQL(", ").join(sql.Placeholder() * len(data)),
        )
        cur = await conn.execute(query, list(data.values()))
        row = await cur.fetchone()
        assert row is not None
        return await _load_task(conn, row["id"])


@router.patch("/tasks/{task_id}")
async def update_task(
    task_id: uuid.UUID, body: TaskUpdate, user: CurrentUser, database: DatabaseDep
) -> Task:
    changes = _plain(body.model_dump(exclude_unset=True))
    for required in ("title", "status", "priority"):
        if required in changes and changes[required] is None:
            raise AppError(422, "invalid_input", f"{required} cannot be empty")
    async with database.as_user(user) as conn:
        if changes:
            query = sql.SQL(
                "update venturelab.venture_tasks set {} where id = %s returning id"
            ).format(
                sql.SQL(", ").join(
                    sql.SQL("{} = {}").format(sql.Identifier(k), sql.Placeholder()) for k in changes
                )
            )
            cur = await conn.execute(query, [*changes.values(), task_id])
            if await cur.fetchone() is None:
                await _load_task(conn, task_id)
                raise Forbidden("You can view this task but not edit it")
        return await _load_task(conn, task_id)


@router.delete("/tasks/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_task(task_id: uuid.UUID, user: CurrentUser, database: DatabaseDep) -> Response:
    async with database.as_user(user) as conn:
        cur = await conn.execute(
            "delete from venturelab.venture_tasks where id = %s returning id", (task_id,)
        )
        if await cur.fetchone() is None:
            await _load_task(conn, task_id)
            raise Forbidden("You can't delete this task")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
