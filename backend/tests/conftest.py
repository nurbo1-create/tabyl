from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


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


@pytest.fixture
def app(settings: Settings, clock: FakeClock):
    return create_app(settings, clock=clock)


def make_client(app, csrf: bool = True) -> TestClient:
    """A browser-like client: https (cookies are Secure outside development) and,
    by default, a CSRF token fetched once and echoed on every request, like the
    frontend does. ``csrf=False`` gives a client that never sends the header."""
    # raise_server_exceptions=False: assert on the 500 response the browser would get.
    client = TestClient(app, base_url="https://testserver", raise_server_exceptions=False)
    if csrf:
        token = client.get("/api/v1/auth/csrf").json()["csrf_token"]
        client.headers["X-CSRF-Token"] = token
    return client


@pytest.fixture
def client(app) -> TestClient:
    with make_client(app) as test_client:
        yield test_client
