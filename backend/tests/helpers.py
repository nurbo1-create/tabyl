"""Shared test helpers. All accounts, passwords and contacts are synthetic."""

from fastapi.testclient import TestClient

AUTH = "/api/v1/auth"
LISTINGS = "/api/v1/listings"

PASSWORD = "test-password-1"

LOST_KEYS = {
    "type": "LOST",
    "title": "Кілттер жоғалды / Потеряны ключи",
    "category": "KEYS",
    "description": "Жоғалған жері: университет маңы",
    "city": "Астана",
    "approximate_location": "Университет маңы",
    "event_date": "2026-11-30",
    "contact_method": "TELEGRAM",
    "contact_value": "@example_test_contact",
    "contact_consent": True,
}


def sign_up_and_in(client: TestClient, name: str = "alice") -> dict:
    """Registers <name>@example.com and signs the client in. Returns the public user."""
    email = f"{name}@example.com"
    body = {"display_name": name.title(), "email": email, "password": PASSWORD}
    assert client.post(f"{AUTH}/register", json=body).status_code == 201
    response = client.post(f"{AUTH}/login", json={"email": email, "password": PASSWORD})
    assert response.status_code == 200, response.text
    return response.json()


def create_listing(client: TestClient, **overrides) -> dict:
    response = client.post(LISTINGS, json={**LOST_KEYS, **overrides})
    assert response.status_code == 201, response.text
    return response.json()
