import os
import shutil
import subprocess
import sys
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

# Ad-hoc Settings(...) in tests default to the in-memory store; the `store`
# fixture below decides explicitly for the shared `app` fixture.
os.environ.setdefault("TABYL_STORAGE", "memory")

BACKEND_DIR = Path(__file__).resolve().parents[1]
from fastapi.testclient import TestClient  # noqa: E402 (env must be set first)

from app.core.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402


class FakeClock:
    """Controllable UTC clock for session-expiry tests."""

    def __init__(self) -> None:
        self.now = datetime(2026, 12, 1, 10, 0, tzinfo=UTC)

    def __call__(self) -> datetime:
        return self.now

    def advance(self, **kwargs: float) -> None:
        self.now += timedelta(**kwargs)


@pytest.fixture
def settings(tmp_path) -> Settings:
    # Photos go to a per-test temp directory, never into the repository.
    return Settings(env="test", media_dir=tmp_path / "media")


@pytest.fixture
def clock() -> FakeClock:
    return FakeClock()


@pytest.fixture(scope="session")
def migrated_sqlite_template(tmp_path_factory) -> Path:
    """One SQLite file migrated with Нурбек's Alembic revision; copied for each test."""
    path = tmp_path_factory.mktemp("db") / "template.sqlite3"
    subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head"],
        cwd=BACKEND_DIR,
        env={**os.environ, "TABYL_DATABASE_URL": f"sqlite:///{path}"},
        check=True,
        capture_output=True,
    )
    return path


@pytest.fixture(params=["memory", "sqlite"])
def store(request, tmp_path):
    """Every API test runs twice: on the in-memory test double and on real SQLite."""
    if request.param == "memory":
        from app.services.storage import InMemoryStore

        return InMemoryStore()
    from app.db import create_sqlite_store

    db = tmp_path / "tabyl.sqlite3"
    shutil.copy(request.getfixturevalue("migrated_sqlite_template"), db)
    return create_sqlite_store(f"sqlite:///{db}")


@pytest.fixture
def app(settings: Settings, clock: FakeClock, store):
    return create_app(settings, store=store, clock=clock)


class BrowserClient(TestClient):
    """Behaves like the frontend: on every request it copies the current
    ``tabyl_csrf`` cookie into ``X-CSRF-Token`` (so token rotation after login and
    logout is followed). Set ``send_csrf = False`` to act like a forged request.
    Headers passed explicitly to a call win."""

    send_csrf = True

    def request(self, method, url, **kwargs):  # type: ignore[override]
        token = self.cookies.get("tabyl_csrf")
        if self.send_csrf and token:
            kwargs["headers"] = {"X-CSRF-Token": token, **(kwargs.get("headers") or {})}
        return super().request(method, url, **kwargs)


def make_client(app, csrf: bool = True) -> BrowserClient:
    # https base URL: cookies are Secure outside development.
    # raise_server_exceptions=False: assert on the 500 response the browser would get.
    client = BrowserClient(app, base_url="https://testserver", raise_server_exceptions=False)
    client.send_csrf = csrf
    if csrf:
        client.get("/api/v1/auth/me")  # like the app's first request: receives tabyl_csrf
    return client


@pytest.fixture
def client(app) -> TestClient:
    with make_client(app) as test_client:
        yield test_client
