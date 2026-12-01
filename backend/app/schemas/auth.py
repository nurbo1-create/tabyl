"""Auth request/response models (master plan 5.1, 5.3).

Limits match the frontend form (frontend/src/features/auth/authForm.ts).
"""

import re
from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints

_EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


def _normalize_email(value: str) -> str:
    value = value.strip().lower()
    if not _EMAIL_RE.fullmatch(value):
        raise ValueError("Invalid email address")
    return value


Email = Annotated[str, Field(min_length=3, max_length=254), AfterValidator(_normalize_email)]
Password = Annotated[str, Field(min_length=8, max_length=128)]
DisplayName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=50)]


class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    display_name: DisplayName
    email: Email
    password: Password


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: Email
    # No length rule on login: a wrong password is just a 401, not a hint.
    password: Annotated[str, Field(min_length=1, max_length=128)]


class UserPublic(BaseModel):
    """Public User: never email, password hash or session token (master plan 5.1)."""

    id: UUID
    display_name: str
    created_at: datetime


class UserMe(UserPublic):
    """GET /auth/me: the signed-in user also sees their own email."""

    email: str
