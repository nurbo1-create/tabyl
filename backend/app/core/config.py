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

    # Storage (DB-04 + integration): "sqlite" uses Нурбек's repositories in app/db on a
    # file created by `alembic upgrade head`; "memory" is the in-process test double.
    storage: Literal["sqlite", "memory"] = "sqlite"
    # Same default as alembic/env.py, so the API and migrations use one file.
    database_url: str = "sqlite:///./tabyl.sqlite3"

    # Session cookie (master plan 5.1, 6.1): opaque token, HttpOnly, SameSite=Lax.
    session_cookie_name: str = "tabyl_session"
    session_ttl_days: int = 7

    # CSRF (BE-03, master plan 5.1): double-submit cookie + header, plus Origin check.
    csrf_cookie_name: str = "tabyl_csrf"
    csrf_header_name: str = "X-CSRF-Token"
    # Extra browser origins allowed for state-changing requests, besides the API's own
    # origin. Never "*". Example: TABYL_ALLOWED_ORIGINS='["http://localhost:5173"]'
    allowed_origins: list[str] = []

    @property
    def effective_allowed_origins(self) -> set[str]:
        """Configured origins plus the Vite dev server in development (agreed with Нурбол)."""
        origins = {o.rstrip("/") for o in self.allowed_origins}
        if self.env == "development":
            origins |= {"http://localhost:5173", "http://127.0.0.1:5173"}
        return origins

    # Login brute-force protection (BE-03, master plan 5.1, 11.2).
    login_max_failures: int = 5  # per email within the window
    login_max_failures_per_ip: int = 20  # per client address within the window
    login_window_minutes: int = 15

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
