from __future__ import annotations

import uuid

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from platform_core.auth import TokenVerifier
from platform_core.errors import NotAuthenticated

USER_ID = uuid.uuid4()


def test_accepts_a_valid_user_token(token_verifier: TokenVerifier, make_token) -> None:
    user = token_verifier.verify(make_token(USER_ID, email="alice@example.test"))
    assert user.id == USER_ID
    assert user.email == "alice@example.test"
    assert user.claims["sub"] == str(USER_ID)


@pytest.mark.parametrize(
    ("overrides", "reason"),
    [
        ({"aud": "something-else"}, "wrong audience"),
        ({"iss": "https://evil.example/auth/v1"}, "wrong issuer"),
        ({"role": "service_role"}, "service role token"),
        ({"role": "anon"}, "anonymous key"),
        ({"is_anonymous": True}, "anonymous sign-in"),
        ({"sub": "not-a-uuid"}, "malformed subject"),
        ({"exp": None}, "no expiry"),
    ],
)
def test_rejects_tokens_that_are_not_signed_in_users(
    token_verifier: TokenVerifier, make_token, overrides, reason
) -> None:
    with pytest.raises(NotAuthenticated):
        token_verifier.verify(make_token(USER_ID, **overrides))


def test_rejects_expired_tokens(token_verifier: TokenVerifier, make_token) -> None:
    with pytest.raises(NotAuthenticated, match="expired"):
        token_verifier.verify(make_token(USER_ID, expires_in=-120))


def test_rejects_tokens_signed_by_another_key(token_verifier: TokenVerifier, make_token) -> None:
    other_key = ec.generate_private_key(ec.SECP256R1())
    with pytest.raises(NotAuthenticated):
        token_verifier.verify(make_token(USER_ID, key=other_key))


def test_rejects_symmetric_tokens(token_verifier: TokenVerifier, make_token) -> None:
    # A shared-secret (HS256) token must never be accepted, even if it is well formed.
    with pytest.raises(NotAuthenticated):
        token_verifier.verify(make_token(USER_ID, key="a" * 64, algorithm="HS256"))


def test_rejects_unsigned_tokens(token_verifier: TokenVerifier) -> None:
    token = jwt.encode({"sub": str(USER_ID)}, key=None, algorithm="none")
    with pytest.raises(NotAuthenticated):
        token_verifier.verify(token)


def test_rejects_garbage(token_verifier: TokenVerifier) -> None:
    with pytest.raises(NotAuthenticated):
        token_verifier.verify("not.a.token")
