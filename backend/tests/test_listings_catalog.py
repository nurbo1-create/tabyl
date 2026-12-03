"""BE-05: GET /listings — catalog, search, filters, pagination (master plan 5.2, US-06, US-07)."""

from dataclasses import replace
from uuid import UUID

import pytest
from fastapi.testclient import TestClient

from tests.conftest import FakeClock, make_client
from tests.helpers import LISTINGS, create_listing, sign_up_and_in

SUMMARY_FIELDS = {
    "id",
    "type",
    "title",
    "category",
    "color",
    "city",
    "event_date",
    "status",
    "photo_url",
    "created_at",
}


@pytest.fixture
def seeded(client: TestClient, clock: FakeClock) -> dict[str, dict]:
    """Five synthetic listings, one minute apart (oldest first)."""
    sign_up_and_in(client, "alice")
    specs = {
        "keys": dict(type="LOST", category="KEYS", title="Кілттер жоғалды", city="Астана"),
        "phone": dict(
            type="FOUND",
            category="ELECTRONICS",
            title="Найден телефон",
            city="Алматы",
            description="Чёрный телефон в чехле, найден в автобусе.",
        ),
        "card": dict(type="LOST", category="DOCUMENTS", title="Студенттік билет", city="астана"),
        "cat": dict(type="FOUND", category="PETS", title="Найден кот", city="Шымкент"),
        "umbrella": dict(type="LOST", category="OTHER", title="Потерян зонт", city="Астана"),
    }
    created = {}
    for name, spec in specs.items():
        clock.advance(minutes=1)
        created[name] = create_listing(client, **spec)
    return created


def titles(response) -> list[str]:
    assert response.status_code == 200, response.text
    return [item["title"] for item in response.json()["items"]]


def test_guest_sees_active_newest_first(app, seeded) -> None:
    with make_client(app) as guest:
        response = guest.get(LISTINGS)

    body = response.json()
    assert body["total"] == 5 and body["page"] == 1 and body["page_size"] == 20
    assert titles(response) == [
        "Потерян зонт",
        "Найден кот",
        "Студенттік билет",
        "Найден телефон",
        "Кілттер жоғалды",
    ]


def test_catalog_items_carry_no_contact_or_owner(client: TestClient, seeded) -> None:
    response = client.get(LISTINGS)

    for item in response.json()["items"]:
        assert set(item) == SUMMARY_FIELDS
    assert "example_test_contact" not in response.text
    assert "alice@example.com" not in response.text


def test_returned_listings_are_hidden(app, client: TestClient, seeded) -> None:
    store = app.state.listings_service._listings
    keys = store.get_listing(UUID(seeded["keys"]["id"]))
    store.update_listing(replace(keys, status="RETURNED"))  # PATCH /status arrives with BE-06

    response = client.get(LISTINGS)

    assert "Кілттер жоғалды" not in titles(response)
    assert response.json()["total"] == 4


def test_empty_catalog(client: TestClient) -> None:
    assert client.get(LISTINGS).json() == {"items": [], "total": 0, "page": 1, "page_size": 20}


# --- filters (US-07) --------------------------------------------------------


def test_filter_by_type(client: TestClient, seeded) -> None:
    assert titles(client.get(LISTINGS, params={"type": "FOUND"})) == [
        "Найден кот",
        "Найден телефон",
    ]


def test_filter_by_category(client: TestClient, seeded) -> None:
    assert titles(client.get(LISTINGS, params={"category": "DOCUMENTS"})) == ["Студенттік билет"]


def test_filter_by_city_is_exact_and_case_insensitive(client: TestClient, seeded) -> None:
    result = titles(client.get(LISTINGS, params={"city": "  АСТАНА "}))

    assert result == ["Потерян зонт", "Студенттік билет", "Кілттер жоғалды"]
    assert titles(client.get(LISTINGS, params={"city": "Аста"})) == []


def test_search_title_and_description_case_insensitive(client: TestClient, seeded) -> None:
    assert titles(client.get(LISTINGS, params={"q": "НАЙДЕН"})) == ["Найден кот", "Найден телефон"]
    assert titles(client.get(LISTINGS, params={"q": "автобус"})) == ["Найден телефон"]
    assert titles(client.get(LISTINGS, params={"q": "кілт"})) == ["Кілттер жоғалды"]


def test_filters_combine(client: TestClient, seeded) -> None:
    params = {"type": "LOST", "city": "Астана", "q": "зонт"}

    assert titles(client.get(LISTINGS, params=params)) == ["Потерян зонт"]


def test_blank_filters_are_ignored(client: TestClient, seeded) -> None:
    assert client.get(LISTINGS, params={"q": "  ", "city": ""}).json()["total"] == 5


def test_no_match_is_empty_page_not_error(client: TestClient, seeded) -> None:
    response = client.get(LISTINGS, params={"q": "велосипед"})

    assert response.status_code == 200
    assert response.json()["items"] == [] and response.json()["total"] == 0


def test_query_text_is_data_not_code(client: TestClient, seeded) -> None:
    for q in ("' OR 1=1 --", ".*", "%", "<script>"):
        assert client.get(LISTINGS, params={"q": q}).json()["total"] == 0, q


# --- pagination (US-06) -----------------------------------------------------


def test_pagination(client: TestClient, seeded) -> None:
    first = client.get(LISTINGS, params={"page": 1, "page_size": 2}).json()
    third = client.get(LISTINGS, params={"page": 3, "page_size": 2}).json()
    beyond = client.get(LISTINGS, params={"page": 9, "page_size": 2}).json()

    assert [i["title"] for i in first["items"]] == ["Потерян зонт", "Найден кот"]
    assert first["total"] == 5 and first["page"] == 1 and first["page_size"] == 2
    assert [i["title"] for i in third["items"]] == ["Кілттер жоғалды"]
    assert beyond["items"] == [] and beyond["total"] == 5


@pytest.mark.parametrize(
    "params",
    [
        {"page": 0},
        {"page_size": 0},
        {"page_size": 51},
        {"type": "MAYBE"},
        {"category": "WEAPONS"},
        {"q": "x" * 101},
    ],
)
def test_invalid_query_is_422(client: TestClient, params: dict) -> None:
    response = client.get(LISTINGS, params=params)

    assert response.status_code == 422, params
    assert isinstance(response.json()["detail"], list)


def test_catalog_documented(client: TestClient) -> None:
    operation = client.get("/openapi.json").json()["paths"]["/api/v1/listings"]["get"]

    names = {p["name"] for p in operation["parameters"]}
    assert names == {
        "q",
        "type",
        "category",
        "color",
        "city",
        "date_from",
        "date_to",
        "sort",
        "page",
        "page_size",
    }
