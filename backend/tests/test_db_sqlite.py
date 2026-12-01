"""Integration tests for the SQLite migration, repositories and demo seed."""

import sqlite3
from contextlib import closing
from dataclasses import replace
from datetime import UTC, datetime, timedelta, timezone
from pathlib import Path
from uuid import UUID, uuid4

import pytest
from alembic.config import Config
from sqlalchemy.exc import IntegrityError, OperationalError

from alembic import command
from app.core.config import Settings
from app.db import create_sqlite_store
from app.db.seed import DEMO_EMAIL, DEMO_LISTING_ID, DEMO_USER_ID, seed_demo
from app.main import create_app
from app.services.storage import (
    EmailTakenError,
    ListingFilter,
    ListingRecord,
    SessionRecord,
    UserRecord,
)
from tests.conftest import make_client
from tests.helpers import AUTH, LISTINGS, create_listing, sign_up_and_in

NOW = datetime(2026, 11, 1, 12, tzinfo=UTC)
TABLES = {"users", "sessions", "listings"}


@pytest.fixture
def migrated_db(tmp_path, monkeypatch):
    path = tmp_path / "tabyl.sqlite3"
    url = f"sqlite:///{path.as_posix()}"
    monkeypatch.setenv("TABYL_DATABASE_URL", url)
    config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    command.upgrade(config, "head")
    return path, url, config


def _tables(path: Path) -> set[str]:
    with closing(sqlite3.connect(path)) as connection:
        return {row[0] for row in connection.execute("SELECT name FROM sqlite_master")}


def _listing(owner_id: UUID, identifier: int, **changes) -> ListingRecord:
    listing = ListingRecord(
        id=UUID(int=identifier),
        owner_id=owner_id,
        type="LOST",
        status="ACTIVE",
        title="КІЛТ %_",
        description="Ключи возле университета",
        category="KEYS",
        city="АСТАНА",
        approximate_location=None,
        event_date=None,
        contact_method=None,
        contact_value=None,
        contact_consent=False,
        photo_path=None,
        created_at=NOW,
        updated_at=NOW,
    )
    return replace(listing, **changes)


def test_migration_round_trip(migrated_db):
    path, _, config = migrated_db
    assert TABLES <= _tables(path)
    command.check(config)
    command.downgrade(config, "base")
    assert not TABLES & _tables(path)
    command.upgrade(config, "head")
    assert TABLES <= _tables(path)
    command.check(config)


def test_default_api_store_persists_registration_and_listing(migrated_db, settings, clock):
    settings = Settings(env="development", media_dir=settings.media_dir)
    with make_client(create_app(settings, clock=clock)) as first:
        user = sign_up_and_in(first)
        listing = create_listing(first)
        session_token = first.cookies[settings.session_cookie_name]

    with make_client(create_app(settings, clock=clock)) as second:
        second.cookies.set(settings.session_cookie_name, session_token)
        account = second.get(f"{AUTH}/me")
        assert account.status_code == 200
        assert account.json()["id"] == user["id"]
        item = second.get(f"{LISTINGS}/{listing['id']}")
        assert item.status_code == 200
        assert item.json()["id"] == listing["id"]


def test_user_email_uniqueness_and_utc_round_trip(migrated_db):
    _, url, _ = migrated_db
    store = create_sqlite_store(url)
    user = UserRecord(
        uuid4(),
        " USER@Example.com ",
        "synthetic-hash",
        "Test",
        NOW.astimezone(timezone(timedelta(hours=5))),
    )
    store.add_user(user)
    with pytest.raises(EmailTakenError):
        store.add_user(replace(user, id=uuid4(), email="user@example.com"))
    reopened = create_sqlite_store(url)
    saved = reopened.get_user(user.id)
    assert saved == replace(user, email="user@example.com", created_at=NOW)
    assert saved.created_at.tzinfo is UTC
    assert reopened.get_user_by_email("user@example.com") == saved


def test_foreign_keys_guard_sessions_and_listings(migrated_db):
    _, url, _ = migrated_db
    store = create_sqlite_store(url)
    missing_owner_id = uuid4()
    session = SessionRecord(uuid4(), missing_owner_id, "a" * 64, NOW, NOW)
    with pytest.raises(IntegrityError, match="FOREIGN KEY constraint failed"):
        store.add_session(session)
    with pytest.raises(IntegrityError, match="FOREIGN KEY constraint failed"):
        store.add_listing(_listing(missing_owner_id, 1))


def test_session_hash_and_idempotent_revocation(migrated_db):
    _, url, _ = migrated_db
    store = create_sqlite_store(url)
    user = UserRecord(uuid4(), "user@example.com", "synthetic-hash", "Test", NOW)
    store.add_user(user)
    session = SessionRecord(uuid4(), user.id, "a" * 64, NOW + timedelta(days=1), NOW)
    with pytest.raises(IntegrityError, match="ck_sessions_token_hash_sha256"):
        store.add_session(replace(session, token_hash="not-a-hash"))
    store.add_session(session)
    with pytest.raises(IntegrityError, match="UNIQUE constraint failed"):
        store.add_session(replace(session, id=uuid4()))
    store.revoke_session(session.id, NOW)
    store.revoke_session(session.id, NOW + timedelta(hours=1))
    assert store.get_session_by_token_hash(session.token_hash) == replace(session, revoked_at=NOW)


def test_search_combines_filters_and_keeps_total_beyond_last_page(migrated_db):
    _, url, _ = migrated_db
    store = create_sqlite_store(url)
    user = UserRecord(uuid4(), "user@example.com", "synthetic-hash", "Test", NOW)
    other = replace(user, id=uuid4(), email="other@example.com")
    store.add_user(user)
    store.add_user(other)
    title_match = _listing(user.id, 1)
    description_match = _listing(user.id, 2, title="Ключи", description="Возле школы КІЛТ %_")
    newest = _listing(user.id, 3, created_at=NOW + timedelta(seconds=1))
    for item in (
        title_match,
        description_match,
        newest,
        _listing(user.id, 4, city="Астана рядом"),
        _listing(user.id, 5, status="RETURNED"),
        _listing(user.id, 6, category="OTHER"),
        _listing(user.id, 7, type="FOUND"),
        _listing(other.id, 8),
        _listing(user.id, 9, title="КІЛТ abc"),
    ):
        store.add_listing(item)

    where = ListingFilter(
        q="кілт %_", city="астана", status="ACTIVE", category="KEYS", type="LOST", owner_id=user.id
    )
    assert store.search_listings(where, 0, 2) == ([newest, description_match], 3)
    assert store.search_listings(where, 2, 2) == ([title_match], 3)
    assert store.search_listings(where, 5, 2) == ([], 3)
    assert type(store.get_listing(title_match.id).type) is str


def test_seed_is_repeatable_and_preserves_edited_records(migrated_db):
    _, url, _ = migrated_db
    assert seed_demo(url) == (1, 1)
    store = create_sqlite_store(url)
    user = store.get_user(DEMO_USER_ID)
    listing = store.get_listing(DEMO_LISTING_ID)
    assert user.email == "user@example.com"
    assert user.password_hash.startswith("$argon2")
    assert listing.contact_value == "@example_test_contact"
    changed = replace(listing, status="RETURNED")
    store.update_listing(changed)
    assert seed_demo(url) == (0, 0)
    assert store.get_user(DEMO_USER_ID) == user
    assert store.get_listing(DEMO_LISTING_ID) == changed


def test_seed_preserves_existing_user_with_the_same_email(migrated_db):
    _, url, _ = migrated_db
    store = create_sqlite_store(url)
    user = UserRecord(uuid4(), DEMO_EMAIL, "existing-hash", "Existing", NOW)
    store.add_user(user)
    assert seed_demo(url) == (0, 0)
    assert store.get_user_by_email(DEMO_EMAIL) == user
    assert store.get_listing(DEMO_LISTING_ID) is None


def test_seed_does_not_create_an_unmigrated_file(tmp_path):
    path = tmp_path / "missing.sqlite3"
    with pytest.raises(ValueError, match="initialized with Alembic"):
        seed_demo(f"sqlite:///{path.as_posix()}")
    assert not path.exists()


def test_seed_rolls_back_user_when_listing_insert_fails(migrated_db):
    path, url, _ = migrated_db
    with closing(sqlite3.connect(path)) as connection:
        connection.execute("DROP TABLE listings")
    with pytest.raises(OperationalError, match="no such table"):
        seed_demo(url)
    assert create_sqlite_store(url).get_user(DEMO_USER_ID) is None
