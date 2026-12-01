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
