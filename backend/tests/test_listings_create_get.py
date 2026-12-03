"""BE-04: POST /listings and GET /listings/{id} (master plan 2.3, 5.2, 5.3, US-03/04/08)."""

from dataclasses import replace
from uuid import UUID

import pytest
from fastapi.testclient import TestClient

from tests.conftest import make_client
from tests.helpers import LISTINGS, LOST_KEYS, create_listing, sign_up_and_in

DETAIL_FIELDS = {
    "id",
    "type",
    "title",
    "category",
    "color",
    "city",
    "status",
    "photo_url",
    "created_at",
    "description",
    "approximate_location",
    "event_date",
    "contact_method",
    "contact_value",
    "updated_at",
}


@pytest.fixture
def author(client: TestClient) -> TestClient:
    sign_up_and_in(client, "alice")
    return client


# --- create -----------------------------------------------------------------


def test_create_lost_listing(author: TestClient, clock) -> None:
    response = author.post(LISTINGS, json=LOST_KEYS)

    assert response.status_code == 201
    body = response.json()
    assert set(body) == DETAIL_FIELDS
    UUID(body["id"])
    assert body["type"] == "LOST"
    assert body["status"] == "ACTIVE"
    assert body["title"] == LOST_KEYS["title"]
    assert body["city"] == "Астана"
    assert body["event_date"] == "2026-11-30"
    assert body["contact_method"] == "TELEGRAM"
    assert body["contact_value"] == "@example_test_contact"
    assert body["photo_url"] is None
    assert body["created_at"] == body["updated_at"] == "2026-12-01T10:00:00Z"


def test_create_found_listing(author: TestClient) -> None:
    body = create_listing(author, type="FOUND", category="ELECTRONICS")

    assert body["type"] == "FOUND" and body["category"] == "ELECTRONICS"


def test_create_requires_sign_in(client: TestClient) -> None:
    response = client.post(LISTINGS, json=LOST_KEYS)

    assert response.status_code == 401
    assert response.json() == {"detail": "Not authenticated"}


def test_optional_fields_can_be_omitted(author: TestClient) -> None:
    minimal = {
        "type": "FOUND",
        "title": "Найден зонт",
        "category": "OTHER",
        "description": "Чёрный зонт у входа в корпус.",
        "city": "Алматы",
        "contact_consent": False,
    }

    body = create_listing(author, **{k: None for k in LOST_KEYS if k not in minimal}, **minimal)

    assert body["approximate_location"] is None
    assert body["event_date"] is None
    assert body["contact_method"] is None and body["contact_value"] is None


def test_text_is_trimmed_and_blank_location_becomes_null(author: TestClient) -> None:
    body = create_listing(author, title="  Ключи  ", approximate_location="   ")

    assert body["title"] == "Ключи"
    assert body["approximate_location"] is None


@pytest.mark.parametrize(
    "override",
    [
        {"type": "MAYBE"},
        {"category": "WEAPONS"},
        {"title": "ab"},
        {"title": "x" * 121},
        {"description": "short"},
        {"description": "x" * 2001},
        {"city": "A"},
        {"approximate_location": "x" * 201},
        {"event_date": "not-a-date"},
        {"contact_method": "FAX"},
        {"page_views": 100},  # unknown field
    ],
)
def test_create_validation_errors(author: TestClient, override: dict) -> None:
    response = author.post(LISTINGS, json={**LOST_KEYS, **override})

    assert response.status_code == 422, override
    assert isinstance(response.json()["detail"], list)


def test_event_date_cannot_be_in_the_future(author: TestClient) -> None:
    # Clock: 2026-12-01 10:00 UTC = 15:00 in Kazakhstan.
    assert author.post(LISTINGS, json={**LOST_KEYS, "event_date": "2026-12-01"}).status_code == 201

    response = author.post(LISTINGS, json={**LOST_KEYS, "event_date": "2026-12-02"})

    assert response.status_code == 422
    assert response.json() == {"detail": "event_date cannot be in the future"}


# --- contact consent (2.3, US-08) -------------------------------------------


def test_contact_without_consent_is_rejected(author: TestClient) -> None:
    response = author.post(LISTINGS, json={**LOST_KEYS, "contact_consent": False})

    assert response.status_code == 422
    assert "contact_consent" in response.text


def test_consent_requires_method_and_value(author: TestClient) -> None:
    for missing in ("contact_method", "contact_value"):
        body = {k: v for k, v in LOST_KEYS.items() if k != missing}
        assert author.post(LISTINGS, json=body).status_code == 422, missing


@pytest.mark.parametrize(
    ("method", "value", "ok"),
    [
        ("TELEGRAM", "@example_test_contact", True),
        ("TELEGRAM", "example_test", True),
        ("TELEGRAM", "@a b", False),
        ("EMAIL", "finder@example.com", True),
        ("EMAIL", "not-an-email", False),
        ("PHONE", "+7 700 000 00 00", True),
        ("PHONE", "call me", False),
    ],
)
def test_contact_format_matches_method(author: TestClient, method, value, ok) -> None:
    response = author.post(
        LISTINGS, json={**LOST_KEYS, "contact_method": method, "contact_value": value}
    )

    assert (response.status_code == 201) is ok, response.text


def test_registration_email_is_never_published(author: TestClient) -> None:
    body = create_listing(author, contact_consent=False, contact_method=None, contact_value=None)

    details = author.get(f"{LISTINGS}/{body['id']}").text
    assert "alice@example.com" not in details
    assert body["contact_method"] is None and body["contact_value"] is None


# --- read -------------------------------------------------------------------


def test_guest_sees_active_listing_without_contact(app, author: TestClient) -> None:
    """R-D01 (ЛЗ 7): a guest gets no contact, not even in the API response."""
    created = create_listing(author)

    with make_client(app) as guest:
        response = guest.get(f"{LISTINGS}/{created['id']}")

    assert response.status_code == 200
    body = response.json()
    assert body == {**created, "contact_method": None, "contact_value": None}
    assert "example_test_contact" not in response.text
    assert "owner_id" not in response.text


def test_signed_in_user_sees_consented_contact(app, author: TestClient) -> None:
    created = create_listing(author)

    with make_client(app) as other:
        sign_up_and_in(other, "bob")
        body = other.get(f"{LISTINGS}/{created['id']}").json()

    assert body["contact_method"] == "TELEGRAM"
    assert body["contact_value"] == "@example_test_contact"


def test_contact_hidden_again_after_logout(app) -> None:
    with make_client(app) as client:
        sign_up_and_in(client, "alice")
        created = create_listing(client)
        assert client.get(f"{LISTINGS}/{created['id']}").json()["contact_value"]

        client.post("/api/v1/auth/logout")

        assert client.get(f"{LISTINGS}/{created['id']}").json()["contact_value"] is None


def test_no_consent_means_no_contact_even_when_signed_in(app, author: TestClient) -> None:
    created = create_listing(author, contact_consent=False, contact_method=None, contact_value=None)

    with make_client(app) as other:
        sign_up_and_in(other, "bob")
        body = other.get(f"{LISTINGS}/{created['id']}").json()

    assert body["contact_method"] is None and body["contact_value"] is None


def test_unknown_and_malformed_ids_are_404(client: TestClient) -> None:
    for listing_id in ("00000000-0000-4000-8000-000000000001", "not-a-uuid"):
        response = client.get(f"{LISTINGS}/{listing_id}")
        assert response.status_code == 404
        assert response.json() == {"detail": "Listing not found"}


def test_returned_listing_visible_only_to_author(app, author: TestClient) -> None:
    created = create_listing(author)
    # Close it directly in storage: PATCH /status arrives with BE-06.
    store = app.state.listings_service._listings
    listing = store.get_listing(UUID(created["id"]))
    store.update_listing(replace(listing, status="RETURNED"))

    assert author.get(f"{LISTINGS}/{created['id']}").json()["status"] == "RETURNED"
    with make_client(app) as guest:
        assert guest.get(f"{LISTINGS}/{created['id']}").status_code == 404
    with make_client(app) as other:
        sign_up_and_in(other, "bob")
        assert other.get(f"{LISTINGS}/{created['id']}").status_code == 404


def test_listing_endpoints_documented(client: TestClient) -> None:
    paths = client.get("/openapi.json").json()["paths"]

    assert "post" in paths["/api/v1/listings"]
    assert "get" in paths["/api/v1/listings/{listing_id}"]
