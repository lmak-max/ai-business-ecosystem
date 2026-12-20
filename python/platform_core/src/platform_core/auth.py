"""Verify Supabase access tokens.

Only asymmetric signatures (ES256, RS256) are accepted, checked against the
project's published JWKS, so this API never holds a signing secret. The token
must be for a signed-in user: audience `authenticated`, role `authenticated`,
issued by this project's Auth server, unexpired, and not an anonymous session.
"""

from __future__ import annotations

import uuid
from collections.abc import Callable
from dataclasses import dataclass
from typing import Annotated, Any

import jwt
from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from platform_core.errors import NotAuthenticated

ALLOWED_ALGORITHMS = ("ES256", "RS256")
_REQUIRED_CLAIMS = ("sub", "exp", "iat", "iss", "aud", "role")

KeyResolver = Callable[[str], Any]


@dataclass(frozen=True, slots=True)
class AuthenticatedUser:
    """A verified caller. `claims` is passed to Postgres so RLS sees the same identity."""

    id: uuid.UUID
    email: str | None
    claims: dict[str, Any]


class TokenVerifier:
    def __init__(
        self,
        *,
        issuer: str,
        audience: str = "authenticated",
        jwks_url: str | None = None,
        key_resolver: KeyResolver | None = None,
        leeway_seconds: int = 30,
    ) -> None:
        if key_resolver is None:
            if jwks_url is None:
                raise ValueError("TokenVerifier needs jwks_url or key_resolver")
            client = jwt.PyJWKClient(jwks_url, cache_keys=True, lifespan=600, timeout=5)
            key_resolver = lambda token: client.get_signing_key_from_jwt(token).key  # noqa: E731
        self._resolve_key = key_resolver
        self._issuer = issuer
        self._audience = audience
        self._leeway = leeway_seconds

    def verify(self, token: str) -> AuthenticatedUser:
        try:
            header = jwt.get_unverified_header(token)
            if header.get("alg") not in ALLOWED_ALGORITHMS:
                raise NotAuthenticated("Unsupported token")
            claims: dict[str, Any] = jwt.decode(
                token,
                key=self._resolve_key(token),
                algorithms=list(ALLOWED_ALGORITHMS),
                audience=self._audience,
                issuer=self._issuer,
                leeway=self._leeway,
                options={"require": list(_REQUIRED_CLAIMS)},
            )
        except NotAuthenticated:
            raise
        except jwt.ExpiredSignatureError as exc:
            raise NotAuthenticated("Your session has expired. Sign in again.") from exc
        except (jwt.PyJWTError, ValueError) as exc:
            raise NotAuthenticated("Invalid session") from exc

        if claims.get("role") != "authenticated" or claims.get("is_anonymous") is True:
            raise NotAuthenticated("Invalid session")
        try:
            user_id = uuid.UUID(str(claims["sub"]))
        except ValueError as exc:
            raise NotAuthenticated("Invalid session") from exc

        email = claims.get("email")
        return AuthenticatedUser(
            id=user_id, email=email if isinstance(email, str) else None, claims=claims
        )


_bearer = HTTPBearer(auto_error=False)


def get_token_verifier(request: Request) -> TokenVerifier:
    verifier: TokenVerifier = request.app.state.token_verifier
    return verifier


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    verifier: Annotated[TokenVerifier, Depends(get_token_verifier)],
) -> AuthenticatedUser:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise NotAuthenticated()
    return verifier.verify(credentials.credentials)


CurrentUser = Annotated[AuthenticatedUser, Depends(get_current_user)]
