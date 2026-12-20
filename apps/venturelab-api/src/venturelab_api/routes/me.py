"""The signed-in user's profile and organizations.

Every query runs through `Database.as_user`, so Row Level Security decides what
is visible. The `auth.uid()` filters only pick the caller's own rows out of what
RLS already allows (for example, not a teammate's profile).
"""

from __future__ import annotations

import uuid
from typing import Literal

from fastapi import APIRouter
from platform_core.auth import CurrentUser
from platform_core.db import DatabaseDep
from platform_core.errors import NotFound
from pydantic import BaseModel

router = APIRouter(tags=["account"])


class Organization(BaseModel):
    id: uuid.UUID
    name: str
    is_personal: bool
    role: Literal["owner", "admin", "member", "viewer"]


class Me(BaseModel):
    id: uuid.UUID
    email: str | None
    full_name: str | None
    country_code: str | None
    default_currency: str
    locale: str
    timezone: str
    organizations: list[Organization]


@router.get("/me")
async def get_me(user: CurrentUser, database: DatabaseDep) -> Me:
    async with database.as_user(user) as conn:
        cur = await conn.execute(
            "select id, full_name, country_code, default_currency, locale, timezone "
            "from public.profiles where id = auth.uid()"
        )
        profile = await cur.fetchone()
        if profile is None:
            raise NotFound("Profile not found")
        cur = await conn.execute(
            "select o.id, o.name, o.is_personal, m.role::text as role "
            "from public.organizations o "
            "join public.organization_members m on m.organization_id = o.id "
            "where m.user_id = auth.uid() "
            "order by o.is_personal desc, o.name"
        )
        organizations = [Organization(**row) for row in await cur.fetchall()]
    return Me(email=user.email, organizations=organizations, **profile)
