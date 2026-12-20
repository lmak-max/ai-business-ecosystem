from __future__ import annotations

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from platform_core.db import DatabaseDep

router = APIRouter(tags=["health"])


@router.get("/health")
async def health(request: Request) -> dict[str, str]:
    """Liveness: the process is up. Touches no dependencies."""
    return {
        "status": "ok",
        "service": "venturelab-api",
        "environment": request.app.state.settings.app_env,
    }


@router.get("/health/ready", response_model=None)
async def ready(database: DatabaseDep) -> dict[str, str] | JSONResponse:
    """Readiness: the database is reachable."""
    try:
        ok = await database.ping()
    except Exception:
        ok = False
    if not ok:
        return JSONResponse({"status": "unavailable", "database": "unreachable"}, status_code=503)
    return {"status": "ok", "database": "ok"}
