"""SQLite implementation of the backend storage protocols."""

import sqlite3
from dataclasses import asdict, fields
from datetime import datetime
from typing import TypeVar
from uuid import UUID

from sqlalchemy import create_engine, event, func, make_url, or_, select, update
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.engine import Connection, Engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import NullPool

from app.models import Listing, User
from app.models import Session as StoredSession
from app.services.storage import (
    EmailTakenError,
    ListingFilter,
    ListingRecord,
    ListingRepository,
    SessionRecord,
    SessionRepository,
    UserRecord,
    UserRepository,
)

Record = TypeVar("Record", UserRecord, SessionRecord, ListingRecord)


def _read_record(record_type: type[Record], row: User | StoredSession | Listing) -> Record:
    values = {field.name: getattr(row, field.name) for field in fields(record_type)}
    if isinstance(row, Listing):
        for name in ("type", "status", "category", "contact_method", "color"):
            if values[name] is not None:
                values[name] = str(values[name])
    return record_type(**values)


class SQLiteStore(UserRepository, SessionRepository, ListingRepository):
    def __init__(self, engine: Engine) -> None:
        self._sessions = sessionmaker(engine)

    def add_user(self, user: UserRecord) -> None:
        values = asdict(user)
        email = user.email.strip().lower()
        values["email"] = email
        statement = insert(User).values(values).on_conflict_do_nothing(index_elements=[User.email])
        with self._sessions.begin() as db:
            if db.execute(statement).rowcount == 0:
                raise EmailTakenError(email)

    def get_user_by_email(self, email: str) -> UserRecord | None:
        with self._sessions() as db:
            row = db.scalar(select(User).where(User.email == email.strip().lower()))
            return _read_record(UserRecord, row) if row is not None else None

    def get_user(self, user_id: UUID) -> UserRecord | None:
        with self._sessions() as db:
            row = db.get(User, user_id)
            return _read_record(UserRecord, row) if row is not None else None

    def add_session(self, session: SessionRecord) -> None:
        with self._sessions.begin() as db:
            db.add(StoredSession(**asdict(session)))

    def get_session_by_token_hash(self, token_hash: str) -> SessionRecord | None:
        with self._sessions() as db:
            row = db.scalar(select(StoredSession).where(StoredSession.token_hash == token_hash))
            return _read_record(SessionRecord, row) if row is not None else None

    def revoke_session(self, session_id: UUID, revoked_at: datetime) -> None:
        statement = (
            update(StoredSession)
            .where(StoredSession.id == session_id, StoredSession.revoked_at.is_(None))
            .values(revoked_at=revoked_at)
        )
        with self._sessions.begin() as db:
            db.execute(statement)

    def add_listing(self, listing: ListingRecord) -> None:
        with self._sessions.begin() as db:
            db.add(Listing(**asdict(listing)))

    def get_listing(self, listing_id: UUID) -> ListingRecord | None:
        with self._sessions() as db:
            row = db.get(Listing, listing_id)
            return _read_record(ListingRecord, row) if row is not None else None

    def update_listing(self, listing: ListingRecord) -> None:
        values = asdict(listing)
        values.pop("id")
        statement = update(Listing).where(Listing.id == listing.id).values(values)
        with self._sessions.begin() as db:
            if db.execute(statement).rowcount == 0:
                raise KeyError(listing.id)

    def search_listings(
        self, where: ListingFilter, offset: int, limit: int
    ) -> tuple[list[ListingRecord], int]:
        filters = [Listing.deleted_at.is_(None)]  # soft-deleted listings are never listed
        filters += [
            column == value
            for column, value in (
                (Listing.status, where.status),
                (Listing.owner_id, where.owner_id),
                (Listing.type, where.type),
                (Listing.category, where.category),
                (Listing.color, where.color),
            )
            if value is not None
        ]
        if where.city:
            filters.append(func.casefold(Listing.city) == where.city.casefold())
        if where.q:
            q = where.q.casefold()
            filters.append(
                or_(
                    func.instr(func.casefold(Listing.title), q) > 0,
                    func.instr(func.casefold(Listing.description), q) > 0,
                    func.instr(func.casefold(func.coalesce(Listing.approximate_location, "")), q)
                    > 0,
                )
            )
        if where.date_from:
            filters.append(Listing.event_date >= where.date_from)
        if where.date_to:
            filters.append(Listing.event_date <= where.date_to)

        order = [Listing.created_at.desc(), Listing.id.desc()]
        if where.sort == "event_date":
            order = [Listing.event_date.is_(None), Listing.event_date.desc(), *order]
        page = select(Listing).where(*filters).order_by(*order).offset(offset).limit(limit)
        count = select(func.count()).select_from(Listing).where(*filters)
        with self._sessions.begin() as db:
            total = db.execute(count).scalar_one()
            return [_read_record(ListingRecord, row) for row in db.scalars(page)], total

    def list_cities(self, status: str) -> list[str]:
        statement = (
            select(Listing.city)
            .where(Listing.status == status, Listing.deleted_at.is_(None))
            .distinct()
        )
        with self._sessions() as db:
            return sorted(db.scalars(statement), key=str.casefold)


def create_sqlite_store(database_url: str) -> SQLiteStore:
    """Create a thread-safe store for a SQLite database initialized with Alembic."""
    return SQLiteStore(_create_sqlite_engine(database_url))


def _create_sqlite_engine(database_url: str) -> Engine:
    url = make_url(database_url)
    if url.drivername not in {"sqlite", "sqlite+pysqlite"}:
        raise ValueError("database_url must use sqlite or sqlite+pysqlite")
    if url.database in {None, "", ":memory:"}:
        raise ValueError("create_sqlite_store requires a SQLite database file")
    engine = create_engine(url, poolclass=NullPool, connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def configure_sqlite(connection: sqlite3.Connection, _record: object) -> None:
        connection.isolation_level = None
        connection.execute("PRAGMA foreign_keys=ON")
        connection.create_function("casefold", 1, str.casefold, deterministic=True)

    @event.listens_for(engine, "begin")
    def begin_sqlite(connection: Connection) -> None:
        # An explicit transaction gives the page and its total one read snapshot.
        connection.exec_driver_sql("BEGIN")

    return engine
