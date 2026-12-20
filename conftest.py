"""Test fixtures shared by every Python package in the repository.

Database tests need a database with the migrations applied and the API role
able to log in. They are skipped unless both variables are set:

  TEST_ADMIN_DATABASE_URL  superuser connection, used only to create test users
  TEST_API_DATABASE_URL    connection as venturelab_api, used by the code under test

scripts/test-python.sh sets these up against a local Supabase database.
"""

from __future__ import annotations

import os
import time
import uuid
from collections.abc import AsyncIterator, Callable, Iterator
from typing import Any

import jwt
import psycopg
import pytest
from cryptography.hazmat.primitives.asymmetric import ec

TEST_ISSUER = "https://test-project.supabase.co/auth/v1"


@pytest.fixture(scope="session")
def signing_key() -> ec.EllipticCurvePrivateKey:
    return ec.generate_private_key(ec.SECP256R1())


@pytest.fixture(scope="session")
def make_token(signing_key: ec.EllipticCurvePrivateKey) -> Callable[..., str]:
    def _make(
        sub: uuid.UUID | str,
        /,
        *,
        email: str | None = "user@example.test",
        expires_in: int = 3600,
        key: Any = None,
        algorithm: str = "ES256",
        **overrides: Any,
    ) -> str:
        now = int(time.time())
        claims: dict[str, Any] = {
            "sub": str(sub),
            "email": email,
            "aud": "authenticated",
            "role": "authenticated",
            "iss": TEST_ISSUER,
            "iat": now,
            "exp": now + expires_in,
            "is_anonymous": False,
        }
        claims.update(overrides)
        claims = {k: v for k, v in claims.items() if v is not None}
        return jwt.encode(claims, key or signing_key, algorithm=algorithm, headers={"kid": "test"})

    return _make


@pytest.fixture(scope="session")
def token_verifier(signing_key: ec.EllipticCurvePrivateKey) -> Any:
    from platform_core.auth import TokenVerifier

    public_key = signing_key.public_key()
    return TokenVerifier(issuer=TEST_ISSUER, key_resolver=lambda _token: public_key)


# ---------------------------------------------------------------- database
ADMIN_URL = os.environ.get("TEST_ADMIN_DATABASE_URL")
API_URL = os.environ.get("TEST_API_DATABASE_URL")


def pytest_collection_modifyitems(items: list[pytest.Item]) -> None:
    if ADMIN_URL and API_URL:
        return
    skip = pytest.mark.skip(
        reason="set TEST_ADMIN_DATABASE_URL and TEST_API_DATABASE_URL to run database tests"
    )
    for item in items:
        if item.get_closest_marker("db"):
            item.add_marker(skip)


@pytest.fixture
def create_user() -> Iterator[Callable[..., uuid.UUID]]:
    """Insert users into auth.users (the sign-up trigger builds their workspace); delete after."""
    assert ADMIN_URL
    created: list[uuid.UUID] = []
    with psycopg.connect(ADMIN_URL, autocommit=True) as conn:

        def _create(email: str, full_name: str | None = None) -> uuid.UUID:
            user_id = uuid.uuid4()
            meta = psycopg.types.json.Jsonb({"full_name": full_name} if full_name else {})
            conn.execute(
                "insert into auth.users (id, email, raw_user_meta_data) values (%s, %s, %s)",
                (user_id, email, meta),
            )
            created.append(user_id)
            return user_id

        yield _create
        for user_id in created:
            conn.execute("delete from auth.users where id = %s", (user_id,))


@pytest.fixture
async def database() -> AsyncIterator[Any]:
    from platform_core.db import Database

    assert API_URL
    db = Database(API_URL, max_size=2)
    await db.open()
    try:
        yield db
    finally:
        await db.close()
