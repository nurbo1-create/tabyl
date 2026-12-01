"""FastAPI entrypoint.

Run locally:  uvicorn app.main:app --reload --port 8000
"""

from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from typing import Protocol

from fastapi import FastAPI

from app import __version__
from app.core.config import Settings, get_settings
from app.core.csrf import CSRFMiddleware
from app.core.errors import register_error_handlers
from app.core.rate_limit import LoginRateLimiter
from app.media.storage import MediaStorage
from app.routers import health, media
from app.routers.api import api_router
from app.services.auth_service import AuthService, utc_now
from app.services.listings_service import ListingsService
from app.services.storage import (
    InMemoryStore,
    ListingRepository,
    SessionRepository,
    UserRepository,
)


class Store(UserRepository, SessionRepository, ListingRepository, Protocol):
    """Anything that implements all three storage protocols."""


REQUIRED_TABLES = ("users", "sessions", "listings")


def build_store(settings: Settings) -> Store:
    if settings.storage == "memory":
        # TEST DOUBLE: data is lost on restart (tests, quick experiments).
        return InMemoryStore()
    from app.db import create_sqlite_store  # Нурбек, DB-04

    return create_sqlite_store(settings.database_url)


def check_schema(settings: Settings) -> None:
    """Fail fast with a clear message instead of 500s if migrations were not applied."""
    if settings.storage != "sqlite":
        return
    from sqlalchemy import create_engine, inspect

    engine = create_engine(settings.database_url)
    try:
        missing = [t for t in REQUIRED_TABLES if not inspect(engine).has_table(t)]
    finally:
        engine.dispose()
    if missing:
        raise RuntimeError(
            f"Database {settings.database_url} has no tables {missing}. "
            "Run `alembic upgrade head` in backend/ first."
        )


def create_app(
    settings: Settings | None = None,
    store: Store | None = None,
    clock: Callable[[], datetime] = utc_now,
) -> FastAPI:
    settings = settings or get_settings()
    docs = settings.docs_enabled
    own_store = store is None

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        if own_store:
            check_schema(settings)
        yield

    app = FastAPI(
        title=settings.app_name,
        version=__version__,
        description="Tabyl — lost and found items. API contract v0.1 (master plan, section 5).",
        docs_url="/docs" if docs else None,
        redoc_url=None,
        openapi_url="/openapi.json" if docs else None,
        lifespan=lifespan,
    )

    store = store or build_store(settings)
    app.state.settings = settings
    app.state.auth_service = AuthService(
        users=store,
        sessions=store,
        session_ttl=timedelta(days=settings.session_ttl_days),
        clock=clock,
    )
    app.state.listings_service = ListingsService(listings=store, clock=clock)
    app.state.media_storage = MediaStorage(settings.media_dir)
    app.state.login_limiter = LoginRateLimiter(
        clock=clock,
        max_per_email=settings.login_max_failures,
        max_per_ip=settings.login_max_failures_per_ip,
        window=timedelta(minutes=settings.login_window_minutes),
    )

    app.add_middleware(CSRFMiddleware, settings=settings)

    register_error_handlers(app)
    app.include_router(health.router)
    app.include_router(media.router)
    app.include_router(api_router, prefix=settings.api_prefix)
    return app


app = create_app()
