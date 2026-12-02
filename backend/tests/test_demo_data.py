"""Lab 11: the synthetic demo catalog is generated with a fixed seed and is usable."""

import sqlite3
from contextlib import closing

from app.core.config import Settings
from app.db.demo_data import DEMO_PASSWORD, load_demo_data
from app.main import create_app
from tests.conftest import make_client
from tests.helpers import AUTH, LISTINGS
from tests.test_db_sqlite import migrated_db  # noqa: F401  (pytest fixture)


def _rows(path, sql):
    with closing(sqlite3.connect(path)) as connection:
        return connection.execute(sql).fetchall()


def test_demo_data_fills_an_empty_catalog_once(migrated_db, tmp_path) -> None:  # noqa: F811
    path, url, _ = migrated_db
    media = tmp_path / "media"

    assert load_demo_data(url, media, if_empty=True) == 70
    assert load_demo_data(url, media, if_empty=True) == 0  # no duplicates on restart

    assert _rows(path, "SELECT count(*) FROM users") == [(8,)]
    categories = _rows(path, "SELECT count(DISTINCT category), count(DISTINCT city) FROM listings")
    assert categories == [(7, 6)]
    with_photo = _rows(path, "SELECT photo_path FROM listings WHERE photo_path IS NOT NULL")
    assert len(with_photo) > 30
    assert all((media / name).is_file() for (name,) in with_photo)
    # No real contacts: only the reserved demo patterns.
    contacts = _rows(path, "SELECT contact_value FROM listings WHERE contact_value IS NOT NULL")
    assert all(v.startswith(("@demo_contact_", "+7 700 000 00")) for (v,) in contacts)


def test_demo_catalog_is_browsable_and_has_matches(migrated_db, tmp_path) -> None:  # noqa: F811
    _, url, _ = migrated_db
    media = tmp_path / "media"
    load_demo_data(url, media)
    settings = Settings(env="development", database_url=url, media_dir=media)

    with make_client(create_app(settings)) as client:
        catalog = client.get(LISTINGS, params={"page_size": 50}).json()
        assert catalog["total"] >= 50
        assert len(client.get(f"{LISTINGS}/cities").json()) == 6
        with_matches = [
            item
            for item in catalog["items"]
            if client.get(f"{LISTINGS}/{item['id']}/matches").json()
        ]
        assert len(with_matches) >= 8

        login = {"email": "demo1@example.com", "password": DEMO_PASSWORD}
        assert client.post(f"{AUTH}/login", json=login).status_code == 200
