"""Lab 5 WBS 1.4.2 (filters by colour, date and place) and 1.5 (Smart Matching, UAT-06).

All listings are synthetic.
"""

from datetime import date
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.schemas.listings import MatchReason
from app.services.matching import MIN_SCORE, best_matches, score
from app.services.storage import ListingRecord
from tests.conftest import FakeClock, make_client
from tests.helpers import LISTINGS, create_listing, sign_up_and_in


def titles(response) -> list[str]:
    assert response.status_code == 200, response.text
    return [item["title"] for item in response.json()["items"]]


@pytest.fixture
def catalog(client: TestClient, clock: FakeClock) -> dict[str, dict]:
    sign_up_and_in(client, "alice")
    specs = {
        "bag": dict(
            title="Қара рюкзак жоғалды",
            category="ACCESSORIES",
            color="BLACK",
            city="Астана",
            approximate_location="ЕНУ, 3-корпус",
            event_date="2026-11-20",
        ),
        "phone": dict(
            type="FOUND",
            title="Найден телефон",
            category="ELECTRONICS",
            color="WHITE",
            city="Алматы",
            approximate_location="Автобус 92",
            event_date="2026-11-05",
        ),
        "keys": dict(title="Кілттер жоғалды", category="KEYS", color=None, event_date=None),
    }
    created = {}
    for name, spec in specs.items():
        clock.advance(minutes=1)
        created[name] = create_listing(client, **spec)
    return created


def test_listing_keeps_its_colour(catalog) -> None:
    assert catalog["bag"]["color"] == "BLACK"
    assert catalog["keys"]["color"] is None


def test_filter_by_colour(client, catalog) -> None:
    assert titles(client.get(LISTINGS, params={"color": "WHITE"})) == ["Найден телефон"]


def test_unknown_colour_is_rejected(client, catalog) -> None:
    assert client.get(LISTINGS, params={"color": "PINK"}).status_code == 422


def test_filter_by_date_range_is_inclusive_and_skips_undated(client, catalog) -> None:
    response = client.get(LISTINGS, params={"date_from": "2026-11-20", "date_to": "2026-11-20"})
    assert titles(response) == ["Қара рюкзак жоғалды"]
    # Default order is newest publication first; the undated "keys" listing is excluded.
    assert titles(client.get(LISTINGS, params={"date_from": "2026-11-01"})) == [
        "Найден телефон",
        "Қара рюкзак жоғалды",
    ]


def test_reversed_date_range_is_422(client, catalog) -> None:
    response = client.get(LISTINGS, params={"date_from": "2026-11-30", "date_to": "2026-11-01"})
    assert response.status_code == 422


def test_text_search_covers_the_place(client, catalog) -> None:
    assert titles(client.get(LISTINGS, params={"q": "3-корпус"})) == ["Қара рюкзак жоғалды"]


def test_filters_combine_with_and(client, catalog) -> None:
    params = {"city": "Алматы", "color": "BLACK"}
    assert titles(client.get(LISTINGS, params=params)) == []


def test_sort_by_event_date_puts_undated_last(client, catalog) -> None:
    assert titles(client.get(LISTINGS, params={"sort": "event_date"})) == [
        "Қара рюкзак жоғалды",
        "Найден телефон",
        "Кілттер жоғалды",
    ]


def test_cities_lists_active_cities_alphabetically(client, catalog) -> None:
    response = client.get(f"{LISTINGS}/cities")
    assert response.status_code == 200
    assert response.json() == ["Алматы", "Астана"]


# --- Smart Matching -------------------------------------------------------------------


def record(**overrides) -> ListingRecord:
    base = dict(
        id=uuid4(),
        owner_id=uuid4(),
        type="LOST",
        status="ACTIVE",
        title="Қара рюкзак жоғалды",
        description="Синтетикалық мысал",
        category="ACCESSORIES",
        city="Астана",
        approximate_location=None,
        event_date=date(2026, 11, 20),
        contact_method=None,
        contact_value=None,
        contact_consent=False,
        photo_path=None,
        created_at=None,
        updated_at=None,
        color="BLACK",
    )
    return ListingRecord(**{**base, **overrides})


def test_full_match_scores_100() -> None:
    lost = record()
    found = record(type="FOUND", title="Қара рюкзак табылды", event_date=date(2026, 11, 22))
    assert score(lost, found) == (100, list(MatchReason))


def test_same_type_never_matches() -> None:
    assert score(record(), record()) == (0, [])


def test_other_category_alone_stays_below_threshold() -> None:
    other = record(type="FOUND", category="KEYS", color="RED", title="Кілт табылды")
    points, reasons = score(record(), other)
    assert points < MIN_SCORE
    assert MatchReason.CATEGORY not in reasons


def test_dates_more_than_a_week_apart_do_not_count() -> None:
    found = record(type="FOUND", event_date=date(2026, 11, 1))
    assert MatchReason.DATE not in score(record(), found)[1]


def test_best_matches_skips_own_listings_and_sorts() -> None:
    lost = record()
    mine = record(type="FOUND", owner_id=lost.owner_id)
    weak = record(type="FOUND", color="RED", title="Сөмке", event_date=None)  # 40 + 15
    strong = record(type="FOUND")
    result = best_matches(lost, [mine, weak, strong])
    assert [m.listing.id for m in result] == [strong.id, weak.id]
    assert result[0].score == 100 and result[1].score == 55


def test_matches_endpoint_finds_the_counterpart(app, client, catalog) -> None:
    with make_client(app) as bob:
        sign_up_and_in(bob, "bob")
        found = create_listing(
            bob,
            type="FOUND",
            title="Табылды: қара рюкзак",
            category="ACCESSORIES",
            color="BLACK",
            city="астана",
            event_date="2026-11-21",
        )
    response = client.get(f"{LISTINGS}/{catalog['bag']['id']}/matches")
    assert response.status_code == 200
    body = response.json()
    assert [m["listing"]["id"] for m in body] == [found["id"]]
    assert body[0]["score"] == 100
    assert "contact_value" not in body[0]["listing"]


def test_matches_of_unknown_listing_is_404(client) -> None:
    assert client.get(f"{LISTINGS}/{uuid4()}/matches").status_code == 404
