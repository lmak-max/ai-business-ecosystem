"""Environment-based configuration shared by every product API."""

from __future__ import annotations

from enum import StrEnum
from typing import Annotated

from pydantic import Field, HttpUrl, PostgresDsn, SecretStr, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Environment(StrEnum):
    DEVELOPMENT = "development"
    TEST = "test"
    STAGING = "staging"
    PRODUCTION = "production"


class PlatformSettings(BaseSettings):
    """Settings every product API needs. Products subclass this to add their own.

    Values come from environment variables (or a local .env file). Startup fails
    with a message naming each missing or invalid variable.
    """

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: Environment = Environment.DEVELOPMENT
    log_level: str = "INFO"

    # Supabase project URL, e.g. https://<project-ref>.supabase.co
    supabase_url: HttpUrl
    # Postgres connection string for this API's own database role
    # (for VentureLab: venturelab_api). Never the postgres superuser.
    database_url: SecretStr
    database_pool_max_size: int = Field(default=10, ge=1, le=100)

    # Comma-separated list of web origins allowed to call the API.
    cors_allowed_origins: Annotated[list[str], NoDecode] = Field(default_factory=list)

    jwt_audience: str = "authenticated"

    @field_validator("cors_allowed_origins", mode="before")
    @classmethod
    def _split_origins(cls, value: object) -> object:
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    @field_validator("database_url")
    @classmethod
    def _check_dsn(cls, value: SecretStr) -> SecretStr:
        PostgresDsn(value.get_secret_value())
        return value

    @property
    def auth_issuer(self) -> str:
        return f"{str(self.supabase_url).rstrip('/')}/auth/v1"

    @property
    def jwks_url(self) -> str:
        return f"{self.auth_issuer}/.well-known/jwks.json"
