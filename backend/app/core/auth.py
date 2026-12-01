"""Password hashing and session tokens (master plan 5.1, 6.1, 11.2).

* Passwords are stored only as Argon2 hashes.
* The session cookie carries an opaque random token; storage keeps only its
  SHA-256 hash, so a leaked table cannot be replayed as cookies.
"""

import hashlib
import secrets

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

_hasher = PasswordHasher()

# Verified against when the email is unknown, so "no such user" and "wrong
# password" take about the same time and cannot be told apart.
_DUMMY_HASH = _hasher.hash("tabyl-timing-equaliser")


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password_hash: str | None, password: str) -> bool:
    try:
        return _hasher.verify(password_hash or _DUMMY_HASH, password) and password_hash is not None
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def new_session_token() -> str:
    return secrets.token_urlsafe(32)


def hash_session_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()
