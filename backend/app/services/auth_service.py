"""Registration, login, logout and session lookup (BE-02, master plan 5.1, US-01/US-02)."""

from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from uuid import uuid4

from app.core.auth import hash_password, hash_session_token, new_session_token, verify_password
from app.services.storage import (
    EmailTakenError,
    SessionRecord,
    SessionRepository,
    UserRecord,
    UserRepository,
)


class EmailAlreadyRegistered(Exception):
    pass


class InvalidCredentials(Exception):
    pass


@dataclass(frozen=True)
class NewSession:
    token: str  # goes into the cookie only; never stored, logged or returned in JSON
    expires_at: datetime


def utc_now() -> datetime:
    return datetime.now(UTC)


class AuthService:
    def __init__(
        self,
        users: UserRepository,
        sessions: SessionRepository,
        session_ttl: timedelta,
        clock: Callable[[], datetime] = utc_now,
    ) -> None:
        self._users = users
        self._sessions = sessions
        self._ttl = session_ttl
        self._now = clock

    def register(self, display_name: str, email: str, password: str) -> UserRecord:
        if self._users.get_user_by_email(email) is not None:
            raise EmailAlreadyRegistered
        user = UserRecord(
            id=uuid4(),
            email=email,
            password_hash=hash_password(password),
            display_name=display_name,
            created_at=self._now(),
        )
        try:
            self._users.add_user(user)
        except EmailTakenError as exc:  # lost a race with a parallel registration
            raise EmailAlreadyRegistered from exc
        return user

    def login(self, email: str, password: str) -> tuple[UserRecord, NewSession]:
        user = self._users.get_user_by_email(email)
        # verify_password runs even for unknown emails (dummy hash): same timing, same error.
        if not verify_password(user.password_hash if user else None, password) or user is None:
            raise InvalidCredentials
        return user, self._start_session(user)

    def _start_session(self, user: UserRecord) -> NewSession:
        token = new_session_token()
        now = self._now()
        expires_at = now + self._ttl
        self._sessions.add_session(
            SessionRecord(
                id=uuid4(),
                user_id=user.id,
                token_hash=hash_session_token(token),
                expires_at=expires_at,
                created_at=now,
            )
        )
        return NewSession(token=token, expires_at=expires_at)

    def _active_session(self, token: str | None) -> SessionRecord | None:
        if not token:
            return None
        session = self._sessions.get_session_by_token_hash(hash_session_token(token))
        if session is None or session.revoked_at is not None or session.expires_at <= self._now():
            return None
        return session

    def user_for_token(self, token: str | None) -> UserRecord | None:
        session = self._active_session(token)
        return self._users.get_user(session.user_id) if session else None

    def logout(self, token: str | None) -> None:
        """Invalidate the session on the server. Idempotent: no session is fine."""
        session = self._active_session(token)
        if session is not None:
            self._sessions.revoke_session(session.id, self._now())
