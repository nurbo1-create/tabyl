"""Insert synthetic demo records into an explicitly selected SQLite database."""

import argparse
from datetime import UTC, datetime
from pathlib import Path
from secrets import token_urlsafe
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.exc import SQLAlchemyError

from app.core.auth import hash_password
from app.db import _create_sqlite_engine
from app.models import Listing, User

DEMO_USER_ID = UUID("b755b57f-923f-4c1a-ae49-e038eeba449a")
DEMO_LISTING_ID = UUID("92ec100f-99bd-49bf-b8b4-e1121ce08527")
DEMO_EMAIL = "user@example.com"


def seed_demo(database_url: str) -> tuple[int, int]:
    """Return the number of new users and listings."""
    engine = _create_sqlite_engine(database_url)
    database = engine.url.database
    if not database or not Path(database).is_file():
        raise ValueError("Select an existing SQLite file initialized with Alembic")

    now = datetime.now(UTC)
    user = insert(User).values(
        id=DEMO_USER_ID,
        email=DEMO_EMAIL,
        password_hash=hash_password(token_urlsafe(32)),
        display_name="Tabyl Demo",
        created_at=now,
    )
    listing = insert(Listing).values(
        id=DEMO_LISTING_ID,
        owner_id=DEMO_USER_ID,
        type="FOUND",
        status="ACTIVE",
        title="Учебный пример: найдены ключи",
        description="Синтетическое объявление для демонстрации каталога Tabyl.",
        category="KEYS",
        city="Астана",
        contact_method="TELEGRAM",
        contact_value="@example_test_contact",
        contact_consent=True,
        created_at=now,
        updated_at=now,
    )

    with engine.begin() as connection:
        users_added = connection.execute(user.on_conflict_do_nothing()).rowcount
        if not users_added:
            owner_email = connection.scalar(select(User.email).where(User.id == DEMO_USER_ID))
            if owner_email != DEMO_EMAIL:
                return 0, 0
        listings_added = connection.execute(listing.on_conflict_do_nothing()).rowcount
        return users_added, listings_added


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database-url", required=True, help="URL of a migrated SQLite file")
    args = parser.parse_args()
    try:
        users, listings = seed_demo(args.database_url)
    except ValueError as error:
        parser.exit(1, f"{error}\n")
    except SQLAlchemyError:
        parser.exit(1, "Could not seed SQLite. Check the file and run the Alembic migration.\n")
    print(f"Inserted {users} demo user(s) and {listings} demo listing(s).")


if __name__ == "__main__":
    main()
