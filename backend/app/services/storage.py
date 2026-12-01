"""Storage interfaces used by the services, plus a TEMPORARY in-memory test double.

TEST DOUBLE — NOT THE DATABASE. Master plan 8.B allows the API to run on
temporary test doubles until Нурбек's SQLAlchemy models and repositories land
(DB-02..DB-04). Field names follow the tables in master plan 6.1, so the
PostgreSQL implementation can replace ``InMemoryStore`` behind the same
Protocols without touching routers or services. Data lives in process memory
and is lost on restart.
"""

import threading
from dataclasses import dataclass, replace
from datetime import datetime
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


class InMemoryStore(UserRepository, SessionRepository):
    """TEST DOUBLE — replace with the PostgreSQL repositories from DB-04."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._users: dict[UUID, UserRecord] = {}
        self._users_by_email: dict[str, UUID] = {}
        self._sessions: dict[UUID, SessionRecord] = {}
        self._sessions_by_hash: dict[str, UUID] = {}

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
