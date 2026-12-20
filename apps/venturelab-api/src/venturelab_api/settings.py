from __future__ import annotations

from functools import lru_cache

from platform_core.settings import PlatformSettings


class Settings(PlatformSettings):
    """VentureLab API settings. Add VentureLab-only variables here."""


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]  # values come from the environment
