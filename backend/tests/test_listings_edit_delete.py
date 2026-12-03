"""FR-16 (#40): PATCH and DELETE /listings/{id} — edit and soft-delete my own listing."""

import io
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from tests.conftest import FakeClock, make_client
from tests.helpers import LISTINGS, LOST_KEYS, create_listing, sign_up_and_in


@pytest.fixture
def alice(client: TestClient) -> TestClient:
    sign_up_and_in(client, "alice")
    return client


@pytest.fixture
def bob(app) -> TestClient:
    with make_client(app) as other:
        sign_up_and_in(other, "bob")
        yield other


def url(listing: dict) -> str:
    return f"{LISTINGS}/{listing['id']}"


def catalog_titles(client: TestClient, **params) -> list[str]:
    return [item["title"] for item in client.get(LISTINGS, params=params).json()["items"]]


# --- PATCH ------------------------------------------------------------------


def test_author_changes_title_and_catalog_shows_it(app, alice, clock: FakeClock) -> None:
    listing = create_listing(alice)
    clock.advance(hours=1)

    response = alice.patch(url(listing), json={"title": "Жаңа атау: кілттер"})

    assert response.status_code == 200
    body = response.json()
    assert body["title"] == "Жаңа атау: кілттер"
    assert body["description"] == listing["description"]  # untouched fields stay
    assert body["updated_at"] == "2026-12-01T11:00:00Z"
    assert body["created_at"] == listing["created_at"]
    with make_client(app) as guest:
        assert catalog_titles(guest) == ["Жаңа атау: кілттер"]


def test_edit_several_fields(alice) -> None:
    listing = create_listing(alice)

    body = alice.patch(
        url(listing),
        json={"type": "FOUND", "category": "ELECTRONICS", "city": "Алматы", "color": "BLACK"},
    ).json()

    assert (body["type"], body["category"], body["city"], body["color"]) == (
        "FOUND",
        "ELECTRONICS",
        "Алматы",
        "BLACK",
    )


def test_same_validation_as_create(alice) -> None:
    listing = create_listing(alice)

    for patch in (
        {"title": "ab"},
        {"description": "short"},
        {"category": "WEAPONS"},
        {"contact_method": "TELEGRAM", "contact_value": "not a handle!"},
        {"status": "RETURNED"},  # status is changed only through PATCH /status
        {"owner_id": "00000000-0000-4000-8000-000000000001"},
    ):
        response = alice.patch(url(listing), json=patch)
        assert response.status_code == 422, patch
        assert isinstance(response.json()["detail"], list)

    assert alice.get(url(listing)).json() == alice.get(url(listing)).json() | {
        "title": listing["title"]
    }


def test_future_event_date_rejected(alice) -> None:
    listing = create_listing(alice)

    response = alice.patch(url(listing), json={"event_date": "2026-12-02"})

    assert response.status_code == 422
    assert response.json() == {"detail": "event_date cannot be in the future"}


def test_withdrawing_consent_removes_contact(app, alice) -> None:
    listing = create_listing(alice)

    body = alice.patch(url(listing), json={"contact_consent": False}).json()

    assert body["contact_method"] is None and body["contact_value"] is None
    stored = app.state.listings_service._listings.get_listing(UUID(listing["id"]))
    assert stored.contact_value is None and stored.contact_consent is False


def test_adding_contact_requires_consent(alice) -> None:
    listing = create_listing(alice, contact_consent=False, contact_method=None, contact_value=None)

    refused = alice.patch(
        url(listing), json={"contact_method": "TELEGRAM", "contact_value": "@example_test_contact"}
    )
    ok = alice.patch(
        url(listing),
        json={
            "contact_consent": True,
            "contact_method": "TELEGRAM",
            "contact_value": "@example_test_contact",
        },
    )

    assert refused.status_code == 422
    assert ok.status_code == 200 and ok.json()["contact_value"] == "@example_test_contact"


def test_empty_patch_changes_nothing(alice, clock: FakeClock) -> None:
    listing = create_listing(alice)
    clock.advance(hours=1)

    body = alice.patch(url(listing), json={}).json()

    assert body == listing


def test_other_user_cannot_edit(alice, bob) -> None:
    listing = create_listing(alice)

    response = bob.patch(url(listing), json={"title": "Чужое изменение"})

    assert response.status_code == 403
    assert response.json() == {"detail": "Only the author can change this listing"}
    assert alice.get(url(listing)).json()["title"] == listing["title"]


def test_guest_cannot_edit(app, alice) -> None:
    listing = create_listing(alice)

    with make_client(app) as guest:
        assert guest.patch(url(listing), json={"title": "Гость"}).status_code == 401
    assert alice.get(url(listing)).json()["title"] == listing["title"]


def test_edit_unknown_or_malformed_is_404(alice) -> None:
    for listing_id in ("00000000-0000-4000-8000-000000000001", "not-a-uuid"):
        response = alice.patch(f"{LISTINGS}/{listing_id}", json={"title": "Ничего"})
        assert response.status_code == 404


# --- DELETE -----------------------------------------------------------------


def test_author_deletes_listing_everywhere(app, alice) -> None:
    keep = create_listing(alice, title="Қалатын хабарландыру")
    gone = create_listing(alice, title="Жойылатын хабарландыру")

    response = alice.delete(url(gone))

    assert response.status_code == 204 and response.content == b""
    assert catalog_titles(alice) == ["Қалатын хабарландыру"]
    mine = alice.get(f"{LISTINGS}/mine").json()
    assert [i["title"] for i in mine["items"]] == ["Қалатын хабарландыру"] and mine["total"] == 1
    assert alice.get(url(gone)).status_code == 404
    with make_client(app) as guest:
        assert guest.get(url(gone)).status_code == 404
    assert keep["id"] != gone["id"]


def test_deleted_listing_is_soft_deleted(app, alice) -> None:
    listing = create_listing(alice)

    alice.delete(url(listing))

    stored = app.state.listings_service._listings.get_listing(UUID(listing["id"]))
    assert stored is not None  # the row stays
    assert stored.deleted_at is not None


def test_deleted_listing_not_in_matches(alice, bob) -> None:
    found = create_listing(alice, type="FOUND", title="Табылды: кілттер", category="KEYS")
    lost = create_listing(bob, type="LOST", title="Жоғалды: кілттер", category="KEYS")
    assert [m["listing"]["id"] for m in bob.get(f"{url(lost)}/matches").json()] == [found["id"]]

    alice.delete(url(found))

    assert bob.get(f"{url(lost)}/matches").json() == []
    assert alice.get(f"{url(found)}/matches").status_code == 404


def test_deleted_city_leaves_city_filter(alice) -> None:
    listing = create_listing(alice, city="Шымкент")
    assert "Шымкент" in alice.get(f"{LISTINGS}/cities").json()

    alice.delete(url(listing))

    assert "Шымкент" not in alice.get(f"{LISTINGS}/cities").json()


def test_deleted_listing_cannot_be_edited_or_closed(alice) -> None:
    listing = create_listing(alice)
    alice.delete(url(listing))

    assert alice.patch(url(listing), json={"title": "Қайта"}).status_code == 404
    assert alice.patch(f"{url(listing)}/status", json={"status": "RETURNED"}).status_code == 404
    assert alice.delete(url(listing)).status_code == 404


def test_returned_listing_can_be_deleted_by_author(alice) -> None:
    listing = create_listing(alice)
    alice.patch(f"{url(listing)}/status", json={"status": "RETURNED"})

    assert alice.delete(url(listing)).status_code == 204
    assert alice.get(f"{LISTINGS}/mine").json()["total"] == 0


def test_delete_removes_photo_file(alice, settings) -> None:
    listing = create_listing(alice)
    image = io.BytesIO()
    Image.new("RGB", (8, 8), (10, 20, 30)).save(image, "PNG")
    photo_url = alice.post(
        f"{url(listing)}/photo", files={"image": ("a.png", image.getvalue(), "image/png")}
    ).json()["photo_url"]
    assert alice.get(photo_url).status_code == 200

    alice.delete(url(listing))

    assert alice.get(photo_url).status_code == 404
    assert list(settings.media_dir.iterdir()) == []


def test_other_user_cannot_delete(alice, bob) -> None:
    listing = create_listing(alice)

    response = bob.delete(url(listing))

    assert response.status_code == 403
    assert alice.get(url(listing)).status_code == 200
    assert catalog_titles(bob) == [listing["title"]]


def test_guest_cannot_delete(app, alice) -> None:
    listing = create_listing(alice)

    with make_client(app) as guest:
        assert guest.delete(url(listing)).status_code == 401
    assert alice.get(url(listing)).status_code == 200


def test_endpoints_documented(client: TestClient) -> None:
    operations = client.get("/openapi.json").json()["paths"]["/api/v1/listings/{listing_id}"]

    assert {"get", "patch", "delete"} <= set(operations)


def test_create_payload_still_accepted_as_full_patch(alice) -> None:
    listing = create_listing(alice)
    full = {**LOST_KEYS, "title": "Толық ауыстыру"}

    assert alice.patch(url(listing), json=full).json()["title"] == "Толық ауыстыру"
