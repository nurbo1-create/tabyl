"""Application settings, read from environment variables (or a local .env file).

Secrets never get default values that could reach production: anything sensitive
added later (session secret, database URL) must come from the environment.
"""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_prefix="TABYL_", extra="ignore")

    env: Literal["development", "test", "production"] = "development"
    app_name: str = "Tabyl API"
    api_prefix: str = "/api/v1"

    # Session cookie (master plan 5.1, 6.1): opaque token, HttpOnly, SameSite=Lax.
    session_cookie_name: str = "tabyl_session"
    session_ttl_days: int = 7

    # Listing photos (master plan 6.3): local directory / Docker volume, demo only.
    media_dir: Path = Path("media")
    max_photo_bytes: int = 5 * 1024 * 1024  # 5 MiB (contract 5.3)

    @property
    def cookie_secure(self) -> bool:
        """Secure=true everywhere except explicit local HTTP development (master plan 5.1)."""
        return self.env != "development"

    @property
    def docs_enabled(self) -> bool:
        """OpenAPI /docs is the shared contract in dev; hidden in production."""
        return self.env != "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
