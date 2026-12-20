"""VentureLab API application."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from platform_core.auth import TokenVerifier
from platform_core.db import Database
from platform_core.errors import install_error_handlers
from platform_core.observability import configure_logging, install_request_logging
from platform_core.settings import Environment

from venturelab_api.routes import dashboard, health, me, tasks, ventures
from venturelab_api.settings import Settings, get_settings

SERVICE_NAME = "venturelab-api"


def create_app(
    settings: Settings | None = None,
    *,
    token_verifier: TokenVerifier | None = None,
    database: Database | None = None,
) -> FastAPI:
    settings = settings or get_settings()
    configure_logging(settings.log_level)

    database = database or Database(
        settings.database_url.get_secret_value(), max_size=settings.database_pool_max_size
    )
    token_verifier = token_verifier or TokenVerifier(
        issuer=settings.auth_issuer, audience=settings.jwt_audience, jwks_url=settings.jwks_url
    )

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        await database.open()
        try:
            yield
        finally:
            await database.close()

    is_production = settings.app_env == Environment.PRODUCTION
    app = FastAPI(
        title="VentureLab API",
        version="0.1.0",
        lifespan=lifespan,
        docs_url=None if is_production else "/docs",
        redoc_url=None,
        openapi_url=None if is_production else "/openapi.json",
    )
    app.state.settings = settings
    app.state.database = database
    app.state.token_verifier = token_verifier

    install_error_handlers(app)
    install_request_logging(app, SERVICE_NAME)
    if settings.cors_allowed_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_allowed_origins,
            allow_credentials=False,
            allow_methods=["GET", "POST", "PATCH", "DELETE"],
            allow_headers=["Authorization", "Content-Type", "X-Request-Id"],
        )

    app.include_router(health.router)
    for module in (me, dashboard, ventures, tasks):
        app.include_router(module.router, prefix="/v1")
    return app
