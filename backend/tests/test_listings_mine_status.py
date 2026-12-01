"""BE-06: GET /listings/mine and PATCH /listings/{id}/status (master plan 5.2, US-09, US-10)."""

import pytest
from fastapi.testclient import TestClient

from tests.conftest import FakeClock, make_client
from tests.helpers import LISTINGS, create_listing, sign_up_and_in

RETURNED = {"status": "RETURNED"}


@pytest.fixture
def alice(client: TestClient) -> TestClient:
    sign_up_and_in(client, "alice")
    return client


@pytest.fixture
def bob(app) -> TestClient:
    with make_client(app) as other:
        sign_up_and_in(other, "bob")
        yield other


def status_url(listing: dict) -> str:
    return f"{LISTINGS}/{listing['id']}/status"


# --- PATCH /status (US-10) --------------------------------------------------


def test_author_marks_listing_returned(alice: TestClient, clock: FakeClock) -> None:
    listing = create_listing(alice)
    clock.advance(hours=2)

    response = alice.patch(status_url(listing), json=RETURNED)

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "RETURNED"
    assert body["id"] == listing["id"]
    assert body["updated_at"] == "2026-12-01T12:00:00Z"
    assert body["created_at"] == listing["created_at"]


def test_returned_listing_leaves_public_catalog(app, alice: TestClient) -> None:
    listing = create_listing(alice)
    alice.patch(status_url(listing), json=RETURNED)

    with make_client(app) as guest:
        assert guest.get(LISTINGS).json()["total"] == 0
        assert guest.get(f"{LISTINGS}/{listing['id']}").status_code == 404
    assert alice.get(f"{LISTINGS}/{listing['id']}").json()["status"] == "RETURNED"


def test_mark_returned_is_idempotent(alice: TestClient, clock: FakeClock) -> None:
    listing = create_listing(alice)
    first = alice.patch(status_url(listing), json=RETURNED).json()
    clock.advance(days=1)

    second = alice.patch(status_url(listing), json=RETURNED)

    assert second.status_code == 200
    assert second.json() == first  # same updated_at: nothing changed


def test_guest_cannot_change_status(app, alice: TestClient) -> None:
    listing = create_listing(alice)

    with make_client(app) as guest:
        response = guest.patch(status_url(listing), json=RETURNED)

    assert response.status_code == 401
    assert alice.get(f"{LISTINGS}/{listing['id']}").json()["status"] == "ACTIVE"


def test_other_user_cannot_change_status(alice: TestClient, bob: TestClient) -> None:
    listing = create_listing(alice)

    response = bob.patch(status_url(listing), json=RETURNED)

    assert response.status_code == 403
    assert response.json() == {"detail": "Only the author can change this listing"}
    assert alice.get(f"{LISTINGS}/{listing['id']}").json()["status"] == "ACTIVE"


def test_other_user_gets_404_for_closed_listing(alice: TestClient, bob: TestClient) -> None:
    listing = create_listing(alice)
    alice.patch(status_url(listing), json=RETURNED)

    assert bob.patch(status_url(listing), json=RETURNED).status_code == 404


def test_unknown_or_malformed_listing_is_404(alice: TestClient) -> None:
    for listing_id in ("00000000-0000-4000-8000-000000000001", "not-a-uuid"):
        response = alice.patch(f"{LISTINGS}/{listing_id}/status", json=RETURNED)
        assert response.status_code == 404


@pytest.mark.parametrize("body", [{"status": "ACTIVE"}, {"status": "LOST"}, {}, {"x": 1}])
def test_only_returned_is_accepted(alice: TestClient, body: dict) -> None:
    listing = create_listing(alice)

    assert alice.patch(status_url(listing), json=body).status_code == 422


# --- GET /mine (US-09) ------------------------------------------------------


def test_mine_lists_own_active_and_returned_newest_first(
    alice: TestClient, bob: TestClient, clock: FakeClock
) -> None:
    old = create_listing(alice, title="Старое объявление")
    clock.advance(minutes=5)
    new = create_listing(alice, title="Новое объявление")
    create_listing(bob, title="Чужое объявление")
    alice.patch(status_url(old), json=RETURNED)

    body = alice.get(f"{LISTINGS}/mine").json()

    assert body["total"] == 2 and body["page"] == 1 and body["page_size"] == 20
    assert [(i["title"], i["status"]) for i in body["items"]] == [
        ("Новое объявление", "ACTIVE"),
        ("Старое объявление", "RETURNED"),
    ]
    assert {i["id"] for i in body["items"]} == {old["id"], new["id"]}
    assert "example_test_contact" not in str(body)  # summaries only


def test_mine_requires_sign_in(client: TestClient) -> None:
    response = client.get(f"{LISTINGS}/mine")

    assert response.status_code == 401


def test_mine_is_not_captured_by_listing_id_route(alice: TestClient) -> None:
    # /listings/mine is declared before /listings/{id} (master plan 5.2).
    assert alice.get(f"{LISTINGS}/mine").status_code == 200


def test_mine_pagination(alice: TestClient, clock: FakeClock) -> None:
    for n in range(3):
        clock.advance(minutes=1)
        create_listing(alice, title=f"Объявление {n}")

    page2 = alice.get(f"{LISTINGS}/mine", params={"page": 2, "page_size": 2}).json()

    assert page2["total"] == 3
    assert [i["title"] for i in page2["items"]] == ["Объявление 0"]
    assert alice.get(f"{LISTINGS}/mine", params={"page_size": 51}).status_code == 422


def test_mine_and_status_documented(client: TestClient) -> None:
    paths = client.get("/openapi.json").json()["paths"]

    assert "get" in paths["/api/v1/listings/mine"]
    assert "patch" in paths["/api/v1/listings/{listing_id}/status"]
