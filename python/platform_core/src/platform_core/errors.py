"""One error format for every API response, and handlers that never leak internals.

Every error body looks like:
    {"error": {"code": "not_found", "message": "Venture not found", "request_id": "..."}}
"""

from __future__ import annotations

import logging

import psycopg.errors
from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger("platform_core.errors")


class AppError(Exception):
    """An error that is safe to show to the caller."""

    def __init__(self, status_code: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


class NotAuthenticated(AppError):
    def __init__(self, message: str = "Sign in to continue") -> None:
        super().__init__(status.HTTP_401_UNAUTHORIZED, "not_authenticated", message)


class Forbidden(AppError):
    def __init__(self, message: str = "You do not have access to this resource") -> None:
        super().__init__(status.HTTP_403_FORBIDDEN, "forbidden", message)


class NotFound(AppError):
    def __init__(self, message: str = "Not found") -> None:
        super().__init__(status.HTTP_404_NOT_FOUND, "not_found", message)


def _body(request: Request, code: str, message: str, **extra: object) -> dict[str, object]:
    error: dict[str, object] = {
        "code": code,
        "message": message,
        "request_id": getattr(request.state, "request_id", None),
    }
    error.update(extra)
    return {"error": error}


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app_error(request: Request, exc: AppError) -> JSONResponse:
        headers = {"WWW-Authenticate": "Bearer"} if exc.status_code == 401 else None
        return JSONResponse(
            _body(request, exc.code, exc.message), status_code=exc.status_code, headers=headers
        )

    @app.exception_handler(RequestValidationError)
    async def _validation(request: Request, exc: RequestValidationError) -> JSONResponse:
        fields = [
            {"field": ".".join(str(p) for p in err["loc"][1:]), "message": err["msg"]}
            for err in exc.errors()
        ]
        return JSONResponse(
            _body(request, "invalid_input", "Some fields are invalid", fields=fields),
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        )

    @app.exception_handler(StarletteHTTPException)
    async def _http(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        return JSONResponse(
            _body(request, "http_error", str(exc.detail)), status_code=exc.status_code
        )

    # Database refusals caused by permissions or RLS mean "not allowed",
    # never "server error". The database's message is not passed on.
    @app.exception_handler(psycopg.errors.InsufficientPrivilege)
    async def _db_forbidden(request: Request, exc: Exception) -> JSONResponse:
        logger.info("database refused an operation", extra={"sqlstate": "42501"})
        return JSONResponse(
            _body(request, "forbidden", "You do not have access to this resource"),
            status_code=status.HTTP_403_FORBIDDEN,
        )

    # Constraint violations mean the input broke a rule the API did not catch first.
    @app.exception_handler(psycopg.errors.IntegrityError)
    async def _db_invalid(request: Request, exc: Exception) -> JSONResponse:
        sqlstate = getattr(exc, "sqlstate", None)
        logger.info("database rejected input", extra={"sqlstate": sqlstate})
        return JSONResponse(
            _body(request, "invalid_input", "Some of the information is not valid"),
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        )

    @app.exception_handler(Exception)
    async def _unexpected(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("unhandled error")
        return JSONResponse(
            _body(request, "internal_error", "Something went wrong. Please try again."),
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )
