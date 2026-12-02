"""Storage protocols (users, sessions, listings) plus a TEMPORARY in-memory test double.

TEST DOUBLE — NOT THE DATABASE. Master plan 8.B allows the API to run on
temporary test doubles until Нурбек's SQLAlchemy models and repositories land
(DB-02..DB-04). Field names follow the tables in master plan 6.1, so the
PostgreSQL implementation can replace ``InMemoryStore`` behind the same
Protocols without touching routers or services. Data lives in process memory
and is lost on restart.
"""

import threading
from dataclasses import dataclass, replace
from datetime import date, datetime
from typing import Protocol
from uuid import UUID


@dataclass(frozen=True)
class UserRecord:
    id: UUID
    email: str  # normalised: trimmed, lower-case
    password_hash: str
    display_name: str
    created_at: datetime


@dataclass(frozen=True)
class SessionRecord:
    id: UUID
    user_id: UUID
    token_hash: str
    expires_at: datetime
    created_at: datetime
    revoked_at: datetime | None = None


@dataclass(frozen=True)
class ListingRecord:
    id: UUID
    owner_id: UUID
    type: str  # ListingType value
    status: str  # ListingStatus value
    title: str
    description: str
    category: str  # Category value
    city: str
    approximate_location: str | None
    event_date: date | None
    contact_method: str | None
    contact_value: str | None
    contact_consent: bool
    photo_path: str | None
    created_at: datetime
    updated_at: datetime
    color: str | None = None  # Color value; added in migration 0002
    # Soft delete (FR-16, #40): set when the author deletes the listing; the row stays.
    deleted_at: datetime | None = None


@dataclass(frozen=True)
class ListingFilter:
    """Catalog query. Text matching is case-insensitive; ``q`` is a substring of title,
    description or approximate location, ``city`` an exact match. ``date_from``/``date_to``
    bound ``event_date`` inclusively. ``sort`` is ``newest`` or ``event_date``."""

    status: str | None = None
    owner_id: UUID | None = None
    type: str | None = None
    category: str | None = None
    city: str | None = None
    q: str | None = None
    color: str | None = None
    date_from: date | None = None
    date_to: date | None = None
    sort: str = "newest"


class EmailTakenError(Exception):
    """Raised when a user with the same normalised email already exists."""


class UserRepository(Protocol):
    def add_user(self, user: UserRecord) -> None: ...
    def get_user_by_email(self, email: str) -> UserRecord | None: ...
    def get_user(self, user_id: UUID) -> UserRecord | None: ...


class SessionRepository(Protocol):
    def add_session(self, session: SessionRecord) -> None: ...
    def get_session_by_token_hash(self, token_hash: str) -> SessionRecord | None: ...
    def revoke_session(self, session_id: UUID, revoked_at: datetime) -> None: ...


class ListingRepository(Protocol):
    def add_listing(self, listing: ListingRecord) -> None: ...
    def get_listing(self, listing_id: UUID) -> ListingRecord | None: ...
    def update_listing(self, listing: ListingRecord) -> None: ...
    def search_listings(
        self, where: ListingFilter, offset: int, limit: int
    ) -> tuple[list[ListingRecord], int]:
        """Matching listings in ``where.sort`` order, plus the total count before paging."""
        ...

    def list_cities(self, status: str) -> list[str]:
        """Distinct cities of listings with ``status``, alphabetically."""
        ...


class InMemoryStore(UserRepository, SessionRepository, ListingRepository):
    """TEST DOUBLE — replace with the PostgreSQL repositories from DB-04."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._users: dict[UUID, UserRecord] = {}
        self._users_by_email: dict[str, UUID] = {}
        self._sessions: dict[UUID, SessionRecord] = {}
        self._sessions_by_hash: dict[str, UUID] = {}
        self._listings: dict[UUID, ListingRecord] = {}

    # users
    def add_user(self, user: UserRecord) -> None:
        with self._lock:
            if user.email in self._users_by_email:
                raise EmailTakenError(user.email)
            self._users[user.id] = user
            self._users_by_email[user.email] = user.id

    def get_user_by_email(self, email: str) -> UserRecord | None:
        user_id = self._users_by_email.get(email)
        return self._users.get(user_id) if user_id else None

    def get_user(self, user_id: UUID) -> UserRecord | None:
        return self._users.get(user_id)

    # sessions
    def add_session(self, session: SessionRecord) -> None:
        with self._lock:
            self._sessions[session.id] = session
            self._sessions_by_hash[session.token_hash] = session.id

    def get_session_by_token_hash(self, token_hash: str) -> SessionRecord | None:
        session_id = self._sessions_by_hash.get(token_hash)
        return self._sessions.get(session_id) if session_id else None

    def revoke_session(self, session_id: UUID, revoked_at: datetime) -> None:
        with self._lock:
            session = self._sessions.get(session_id)
            if session and session.revoked_at is None:
                self._sessions[session_id] = replace(session, revoked_at=revoked_at)

    # listings
    def add_listing(self, listing: ListingRecord) -> None:
        with self._lock:
            self._listings[listing.id] = listing

    def get_listing(self, listing_id: UUID) -> ListingRecord | None:
        return self._listings.get(listing_id)

    def update_listing(self, listing: ListingRecord) -> None:
        with self._lock:
            if listing.id not in self._listings:
                raise KeyError(listing.id)
            self._listings[listing.id] = listing

    def search_listings(
        self, where: ListingFilter, offset: int, limit: int
    ) -> tuple[list[ListingRecord], int]:
        q = where.q.casefold() if where.q else None
        city = where.city.casefold() if where.city else None
        matches = [
            item
            for item in list(self._listings.values())
            if item.deleted_at is None  # soft-deleted listings are never listed
            and (where.status is None or item.status == where.status)
            and (where.owner_id is None or item.owner_id == where.owner_id)
            and (where.type is None or item.type == where.type)
            and (where.category is None or item.category == where.category)
            and (where.color is None or item.color == where.color)
            and (city is None or item.city.casefold() == city)
            and (
                where.date_from is None or (item.event_date and item.event_date >= where.date_from)
            )
            and (where.date_to is None or (item.event_date and item.event_date <= where.date_to))
            and (
                q is None
                or q in item.title.casefold()
                or q in item.description.casefold()
                or q in (item.approximate_location or "").casefold()
            )
        ]
        matches.sort(key=lambda item: (item.created_at, str(item.id)), reverse=True)
        if where.sort == "event_date":
            # Listings without a date go last; stable sort keeps newest-first inside a day.
            matches.sort(key=lambda item: item.event_date or date.min, reverse=True)
        return matches[offset : offset + limit], len(matches)

    def list_cities(self, status: str) -> list[str]:
        cities = {
            item.city
            for item in self._listings.values()
            if item.status == status and item.deleted_at is None
        }
        return sorted(cities, key=str.casefold)
