"""BE-03: CSRF token + Origin check, login rate limit (master plan 5.1, 11.1, 11.2)."""

import pytest
from fastapi.testclient import TestClient

from tests.conftest import FakeClock, make_client
from tests.helpers import AUTH, LISTINGS, LOST_KEYS, PASSWORD, sign_up_and_in

CSRF_FAILED = {"detail": "CSRF token missing or invalid"}
ORIGIN_FAILED = {"detail": "Origin not allowed"}


@pytest.fixture
def bare(app) -> TestClient:
    """A client that never sends X-CSRF-Token (like a forged cross-site form)."""
    with make_client(app, csrf=False) as client:
        yield client


# --- CSRF token -------------------------------------------------------------


def test_csrf_endpoint_returns_token_and_sets_readable_cookie(bare: TestClient) -> None:
    response = bare.get(f"{AUTH}/csrf")

    assert response.status_code == 200
    token = response.json()["csrf_token"]
    assert len(token) == 43
    set_cookie = response.headers["set-cookie"]
    assert set_cookie.startswith(f"tabyl_csrf={token}")
    assert "HttpOnly" not in set_cookie  # the frontend must read it
    assert "SameSite=lax" in set_cookie and "Secure" in set_cookie


def test_token_is_stable_while_cookie_is_valid(bare: TestClient) -> None:
    first = bare.get(f"{AUTH}/csrf").json()["csrf_token"]

    assert bare.get(f"{AUTH}/csrf").json()["csrf_token"] == first
    assert "set-cookie" not in bare.get("/health").headers


@pytest.mark.parametrize(
    ("method", "path", "kwargs"),
    [
        ("post", f"{AUTH}/register", {"json": {"display_name": "Eve", "email": "e@example.com"}}),
        ("post", f"{AUTH}/login", {"json": {"email": "e@example.com", "password": "x"}}),
        ("post", f"{AUTH}/logout", {}),
        ("post", LISTINGS, {"json": LOST_KEYS}),
        ("patch", f"{LISTINGS}/00000000-0000-4000-8000-000000000001/status", {"json": {}}),
        ("post", f"{LISTINGS}/00000000-0000-4000-8000-000000000001/photo", {}),
    ],
)
def test_every_state_change_needs_the_header(bare: TestClient, method, path, kwargs) -> None:
    bare.get(f"{AUTH}/csrf")  # has the cookie, but sends no header

    response = getattr(bare, method)(path, **kwargs)

    assert response.status_code == 403
    assert response.json() == CSRF_FAILED


def test_header_without_cookie_is_rejected_and_cookie_issued(bare: TestClient) -> None:
    response = bare.post(f"{AUTH}/logout", headers={"X-CSRF-Token": "a" * 43})

    assert response.status_code == 403
    assert "tabyl_csrf=" in response.headers["set-cookie"]  # so a retry can succeed


def test_wrong_token_is_rejected(bare: TestClient) -> None:
    bare.get(f"{AUTH}/csrf")

    response = bare.post(f"{AUTH}/logout", headers={"X-CSRF-Token": "b" * 43})

    assert response.json() == CSRF_FAILED


def test_forged_cross_site_request_cannot_create_listing(app) -> None:
    # The victim is signed in; the attacker's page can make the browser send cookies,
    # but cannot read tabyl_csrf, so it cannot set the header.
    with make_client(app) as victim:
        sign_up_and_in(victim, "victim")
        victim.send_csrf = False

        response = victim.post(LISTINGS, json=LOST_KEYS, headers={"Origin": "https://evil.example"})
        assert response.status_code == 403
        assert victim.get(f"{LISTINGS}/mine").json()["total"] == 0


def test_guest_gets_cookie_from_first_auth_me(bare: TestClient) -> None:
    response = bare.get(f"{AUTH}/me")

    assert response.status_code == 401
    assert response.headers["set-cookie"].startswith("tabyl_csrf=")
    assert "Path=/" in response.headers["set-cookie"]


def test_login_and_logout_rotate_the_token(app) -> None:
    with make_client(app) as client:
        before = client.cookies.get("tabyl_csrf")
        sign_up_and_in(client, "alice")
        after_login = client.cookies.get("tabyl_csrf")
        assert after_login and after_login != before

        # The old token no longer works.
        stale = client.post(f"{AUTH}/logout", headers={"X-CSRF-Token": before})
        assert stale.status_code == 403

        assert client.post(f"{AUTH}/logout").status_code == 204
        after_logout = client.cookies.get("tabyl_csrf")
        assert after_logout and after_logout not in (before, after_login)
        assert client.get(f"{AUTH}/me").status_code == 401


def test_safe_methods_need_no_token(bare: TestClient) -> None:
    assert bare.get(LISTINGS).status_code == 200
    assert bare.get(f"{AUTH}/me").status_code == 401  # not 403


# --- Origin -----------------------------------------------------------------


def test_foreign_origin_rejected_even_with_valid_token(client: TestClient) -> None:
    response = client.post(f"{AUTH}/logout", headers={"Origin": "https://evil.example"})

    assert response.status_code == 403
    assert response.json() == ORIGIN_FAILED


def test_null_origin_rejected(client: TestClient) -> None:
    assert client.post(f"{AUTH}/logout", headers={"Origin": "null"}).json() == ORIGIN_FAILED


def test_same_origin_accepted(client: TestClient) -> None:
    # Through the Vite proxy the browser's Origin matches the Host it talks to.
    response = client.post(
        f"{AUTH}/logout",
        headers={"Origin": "http://localhost:5173", "Host": "localhost:5173"},
    )

    assert response.status_code == 204


def test_vite_dev_origin_allowed_in_development() -> None:
    from app.core.config import Settings
    from app.main import create_app
    from app.services.storage import InMemoryStore

    with make_client(create_app(Settings(env="development"), store=InMemoryStore())) as dev:
        ok = dev.post(f"{AUTH}/logout", headers={"Origin": "http://localhost:5173"})
        assert ok.status_code == 204
    with make_client(create_app(Settings(env="production"), store=InMemoryStore())) as prod:
        refused = prod.post(f"{AUTH}/logout", headers={"Origin": "http://localhost:5173"})
        assert refused.json() == ORIGIN_FAILED


def test_configured_origin_accepted(settings, clock) -> None:
    from app.main import create_app

    settings.allowed_origins = ["https://tabyl.example"]
    with make_client(create_app(settings, clock=clock)) as client:
        response = client.post(f"{AUTH}/logout", headers={"Origin": "https://tabyl.example"})
    assert response.status_code == 204


# --- login rate limit -------------------------------------------------------


def fail_login(client: TestClient, email="alice@example.com"):
    return client.post(f"{AUTH}/login", json={"email": email, "password": "wrong-password"})


def test_five_failures_lock_the_email(client: TestClient) -> None:
    sign_up_and_in(client, "alice")
    for _ in range(5):
        assert fail_login(client).status_code == 401

    locked = fail_login(client)
    correct = client.post(
        f"{AUTH}/login", json={"email": "alice@example.com", "password": PASSWORD}
    )

    assert locked.status_code == 429
    assert locked.json() == {"detail": "Too many login attempts, try again later"}
    assert int(locked.headers["retry-after"]) > 0
    assert correct.status_code == 429  # even the right password waits: no oracle


def test_lock_expires_after_window(client: TestClient, clock: FakeClock) -> None:
    sign_up_and_in(client, "alice")
    for _ in range(5):
        fail_login(client)

    clock.advance(minutes=15)

    ok = client.post(f"{AUTH}/login", json={"email": "alice@example.com", "password": PASSWORD})
    assert ok.status_code == 200


def test_lock_is_per_email(client: TestClient) -> None:
    sign_up_and_in(client, "alice")
    sign_up_and_in(client, "bob")
    for _ in range(5):
        fail_login(client, "alice@example.com")

    bob = client.post(f"{AUTH}/login", json={"email": "bob@example.com", "password": PASSWORD})
    assert bob.status_code == 200


def test_success_resets_email_counter(client: TestClient) -> None:
    sign_up_and_in(client, "alice")
    for _ in range(4):
        fail_login(client)
    client.post(f"{AUTH}/login", json={"email": "alice@example.com", "password": PASSWORD})

    for _ in range(4):
        assert fail_login(client).status_code == 401


def test_many_emails_from_one_address_are_limited(client: TestClient) -> None:
    for n in range(20):
        assert fail_login(client, f"user{n}@example.com").status_code == 401

    assert fail_login(client, "someone-else@example.com").status_code == 429


def test_unknown_email_is_counted_too(client: TestClient) -> None:
    for _ in range(5):
        fail_login(client, "ghost@example.com")

    assert fail_login(client, "ghost@example.com").status_code == 429


def test_csrf_endpoint_documented(client: TestClient) -> None:
    assert "get" in client.get("/openapi.json").json()["paths"]["/api/v1/auth/csrf"]
