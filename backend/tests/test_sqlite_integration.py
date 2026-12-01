"""API + Нурбек's SQLite storage (DB-04): data survives a backend restart.

This is the acceptance check agreed with Нурбек: register, publish a listing,
restart the backend, and find the user and the listing still there.
"""

import shutil

import pytest

from app.core.config import Settings
from app.main import create_app
from tests.conftest import make_client
from tests.helpers import AUTH, LISTINGS, PASSWORD, create_listing, sign_up_and_in


@pytest.fixture
def sqlite_settings(tmp_path, migrated_sqlite_template) -> Settings:
    db = tmp_path / "tabyl.sqlite3"
    shutil.copy(migrated_sqlite_template, db)
    return Settings(
        env="test",
        storage="sqlite",
        database_url=f"sqlite:///{db}",
        media_dir=tmp_path / "media",
    )


def test_user_session_and_listing_survive_restart(sqlite_settings: Settings) -> None:
    with make_client(create_app(sqlite_settings)) as before:
        sign_up_and_in(before, "alice")
        listing = create_listing(before, title="Сақталатын хабарландыру")
        before.patch(f"{LISTINGS}/{listing['id']}/status", json={"status": "RETURNED"})
        session_cookie = before.cookies.get("tabyl_session")

    # "Restart": a brand-new app instance on the same database file.
    with make_client(create_app(sqlite_settings)) as after:
        # The old session cookie is still valid after the restart.
        after.cookies.set("tabyl_session", session_cookie, domain="testserver.local")
        assert after.get(f"{AUTH}/me").json()["email"] == "alice@example.com"

        mine = after.get(f"{LISTINGS}/mine").json()
        assert [(i["title"], i["status"]) for i in mine["items"]] == [
            ("Сақталатын хабарландыру", "RETURNED")
        ]

    with make_client(create_app(sqlite_settings)) as fresh:
        response = fresh.post(
            f"{AUTH}/login", json={"email": "alice@example.com", "password": PASSWORD}
        )
        assert response.status_code == 200


def test_startup_fails_clearly_without_migrations(tmp_path) -> None:
    settings = Settings(
        env="test", storage="sqlite", database_url=f"sqlite:///{tmp_path / 'empty.sqlite3'}"
    )

    with pytest.raises(RuntimeError, match="alembic upgrade head"):
        with make_client(create_app(settings), csrf=False):
            pass


def test_memory_storage_needs_no_database(tmp_path) -> None:
    settings = Settings(env="test", storage="memory", database_url="sqlite:///nowhere/x.db")

    with make_client(create_app(settings)) as client:
        assert client.get("/health").status_code == 200
