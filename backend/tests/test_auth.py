"""BE-02: register, login, logout, me (master plan 5.1, US-01, US-02, 11.1).

All accounts and passwords here are synthetic test data.
"""

from fastapi.testclient import TestClient

from tests.conftest import FakeClock, make_client

API = "/api/v1/auth"
COOKIE = "tabyl_session"
ALICE = {"display_name": "Alice Test", "email": "alice@example.com", "password": "correct-horse-1"}


def register(client: TestClient, **overrides) -> dict:
    response = client.post(f"{API}/register", json={**ALICE, **overrides})
    assert response.status_code == 201, response.text
    return response.json()


def login(client: TestClient, email: str = ALICE["email"], password: str = ALICE["password"]):
    return client.post(f"{API}/login", json={"email": email, "password": password})


# --- register (US-01) -------------------------------------------------------


def test_register_returns_public_user_only(client: TestClient) -> None:
    response = client.post(f"{API}/register", json=ALICE)

    assert response.status_code == 201
    body = response.json()
    assert set(body) == {"id", "display_name", "created_at"}
    assert body["display_name"] == "Alice Test"
    assert ALICE["password"] not in response.text
    assert "email" not in body and "password_hash" not in body


def test_register_does_not_sign_in(client: TestClient) -> None:
    response = client.post(f"{API}/register", json=ALICE)

    assert COOKIE not in response.cookies
    assert client.get(f"{API}/me").status_code == 401


def test_register_duplicate_email_is_409_case_insensitive(client: TestClient) -> None:
    register(client)

    response = client.post(f"{API}/register", json={**ALICE, "email": "  ALICE@Example.com "})

    assert response.status_code == 409
    assert response.json() == {"detail": "Email is already registered"}


def test_register_validation_errors(client: TestClient) -> None:
    cases = [
        {"password": "short"},  # < 8
        {"password": "x" * 129},  # > 128
        {"email": "not-an-email"},
        {"display_name": " A "},  # < 2 after trim
        {"display_name": "x" * 51},
    ]
    for override in cases:
        response = client.post(f"{API}/register", json={**ALICE, **override})
        assert response.status_code == 422, override
        assert isinstance(response.json()["detail"], list)


def test_register_rejects_unknown_fields(client: TestClient) -> None:
    response = client.post(f"{API}/register", json={**ALICE, "is_admin": True})

    assert response.status_code == 422


def test_password_is_stored_as_argon2_hash(app, client: TestClient) -> None:
    register(client)

    stored = app.state.auth_service._users.get_user_by_email("alice@example.com")
    assert stored.password_hash.startswith("$argon2")
    assert ALICE["password"] not in stored.password_hash


# --- login (US-02) ----------------------------------------------------------


def test_login_sets_httponly_session_cookie(client: TestClient) -> None:
    register(client)

    response = login(client)

    assert response.status_code == 200
    assert set(response.json()) == {"id", "display_name", "created_at"}
    set_cookie = response.headers["set-cookie"]
    assert set_cookie.startswith(f"{COOKIE}=")
    assert "HttpOnly" in set_cookie
    assert "SameSite=lax" in set_cookie
    assert "Secure" in set_cookie
    assert "Path=/" in set_cookie
    assert "Max-Age=604800" in set_cookie  # 7 days
    token = response.cookies[COOKIE]
    assert token not in response.text  # token only in the cookie, never in JSON


def test_cookie_not_secure_only_in_development() -> None:
    from app.core.config import Settings
    from app.main import create_app
    from app.services.storage import InMemoryStore

    with make_client(create_app(Settings(env="development"), store=InMemoryStore())) as dev:
        register(dev)
        set_cookie = login(dev).headers["set-cookie"]
    assert "HttpOnly" in set_cookie and "Secure" not in set_cookie


def test_login_email_is_case_insensitive(client: TestClient) -> None:
    register(client)

    assert login(client, email=" Alice@EXAMPLE.com").status_code == 200


def test_wrong_password_and_unknown_email_look_the_same(client: TestClient) -> None:
    register(client)

    wrong_password = login(client, password="wrong-password")
    unknown_email = login(client, email="nobody@example.com")

    for response in (wrong_password, unknown_email):
        assert response.status_code == 401
        assert response.json() == {"detail": "Invalid email or password"}
        assert "set-cookie" not in response.headers


def test_session_token_is_stored_hashed(app, client: TestClient) -> None:
    from app.core.auth import hash_session_token

    register(client)
    token = login(client).cookies[COOKIE]

    sessions = app.state.auth_service._sessions
    assert sessions.get_session_by_token_hash(token) is None  # the raw token is not a key
    stored = sessions.get_session_by_token_hash(hash_session_token(token))
    assert stored is not None
    assert stored.token_hash != token and len(stored.token_hash) == 64


# --- me ---------------------------------------------------------------------


def test_me_returns_own_email(client: TestClient) -> None:
    created = register(client)
    login(client)

    response = client.get(f"{API}/me")

    assert response.status_code == 200
    assert response.json() == {**created, "email": "alice@example.com"}


def test_me_without_session_is_401(client: TestClient) -> None:
    response = client.get(f"{API}/me")

    assert response.status_code == 401
    assert response.json() == {"detail": "Not authenticated"}


def test_me_with_forged_cookie_is_401(client: TestClient) -> None:
    client.cookies.set(COOKIE, "forged-token", domain="testserver.local")

    assert client.get(f"{API}/me").status_code == 401


# --- logout and expiry ------------------------------------------------------


def test_logout_invalidates_session_on_server(client: TestClient) -> None:
    register(client)
    token = login(client).cookies[COOKIE]

    response = client.post(f"{API}/logout")

    assert response.status_code == 204
    assert response.content == b""
    assert client.get(f"{API}/me").status_code == 401
    # Replaying the old cookie does not work either: the session is revoked server-side.
    client.cookies.set(COOKIE, token, domain="testserver.local")
    assert client.cookies.get(COOKIE) == token  # the old cookie really is sent again
    assert client.get(f"{API}/me").status_code == 401


def test_logout_without_session_is_204(client: TestClient) -> None:
    assert client.post(f"{API}/logout").status_code == 204


def test_logout_only_ends_own_session(app) -> None:
    with make_client(app) as laptop, make_client(app) as phone:
        register(laptop)
        login(laptop)
        login(phone)

        laptop.post(f"{API}/logout")

        assert laptop.get(f"{API}/me").status_code == 401
        assert phone.get(f"{API}/me").status_code == 200


def test_session_expires_after_7_days(client: TestClient, clock: FakeClock) -> None:
    register(client)
    login(client)

    clock.advance(days=6, hours=23)
    assert client.get(f"{API}/me").status_code == 200

    clock.advance(hours=1)
    assert client.get(f"{API}/me").status_code == 401


# --- OpenAPI ----------------------------------------------------------------


def test_auth_endpoints_documented(client: TestClient) -> None:
    paths = client.get("/openapi.json").json()["paths"]

    assert {"/api/v1/auth/register", "/api/v1/auth/login"} <= set(paths)
    assert {"/api/v1/auth/logout", "/api/v1/auth/me"} <= set(paths)
