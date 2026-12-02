"""Listing request/response models (master plan 5.2, 5.3).

Limits and contact formats mirror the frontend form
(frontend/src/features/listings/listingForm.ts, contactHref.ts).
"""

import re
from datetime import date, datetime
from enum import StrEnum
from typing import Annotated, Generic, Literal, Self, TypeVar
from uuid import UUID

from pydantic import BaseModel, ConfigDict, StringConstraints, model_validator


class ListingType(StrEnum):
    LOST = "LOST"
    FOUND = "FOUND"


class ListingStatus(StrEnum):
    ACTIVE = "ACTIVE"
    RETURNED = "RETURNED"


class Category(StrEnum):
    DOCUMENTS = "DOCUMENTS"
    ELECTRONICS = "ELECTRONICS"
    KEYS = "KEYS"
    CLOTHING = "CLOTHING"
    PETS = "PETS"
    ACCESSORIES = "ACCESSORIES"
    OTHER = "OTHER"


class Color(StrEnum):
    """Main colour of the item (Lab 5, WBS 1.4.2: filter by colour)."""

    BLACK = "BLACK"
    WHITE = "WHITE"
    GRAY = "GRAY"
    RED = "RED"
    BLUE = "BLUE"
    GREEN = "GREEN"
    YELLOW = "YELLOW"
    BROWN = "BROWN"
    OTHER = "OTHER"


class SortOrder(StrEnum):
    NEWEST = "newest"  # publication time, newest first
    EVENT_DATE = "event_date"  # when the item was lost/found, newest first


class ContactMethod(StrEnum):
    PHONE = "PHONE"
    EMAIL = "EMAIL"
    TELEGRAM = "TELEGRAM"


def _text(min_length: int, max_length: int):
    return Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length)
    ]


_CONTACT_PATTERNS: dict[ContactMethod, re.Pattern[str]] = {
    ContactMethod.TELEGRAM: re.compile(r"^@?[A-Za-z0-9_]{5,32}$"),
    ContactMethod.EMAIL: re.compile(r'^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$'),
    ContactMethod.PHONE: re.compile(r"^\+?[\d\s()-]{6,20}$"),
}


class ListingCreate(BaseModel):
    """POST /listings body."""

    model_config = ConfigDict(extra="forbid")

    type: ListingType
    title: _text(3, 120)
    category: Category
    color: Color | None = None
    description: _text(10, 2000)
    city: _text(2, 100)
    approximate_location: _text(0, 200) | None = None
    event_date: date | None = None
    contact_consent: bool = False
    contact_method: ContactMethod | None = None
    contact_value: _text(3, 100) | None = None

    @model_validator(mode="after")
    def _contact_rules(self) -> Self:
        if self.approximate_location == "":
            self.approximate_location = None
        if not self.contact_consent:
            # Master plan 2.3: no public contact without explicit consent.
            if self.contact_method is not None or self.contact_value is not None:
                raise ValueError("Contact can be published only with contact_consent=true")
            return self
        if self.contact_method is None or self.contact_value is None:
            raise ValueError("contact_method and contact_value are required with contact_consent")
        if not _CONTACT_PATTERNS[self.contact_method].fullmatch(self.contact_value):
            raise ValueError(f"contact_value is not a valid {self.contact_method.value} contact")
        return self


class ListingUpdate(BaseModel):
    """PATCH /listings/{id} body (FR-16): any subset of the POST fields.

    The merged result is validated with exactly the same rules as ListingCreate
    (lengths, consent, contact format, date not in the future). Setting
    ``contact_consent`` to false without sending the contact clears it.
    """

    model_config = ConfigDict(extra="forbid")

    type: ListingType | None = None
    title: _text(3, 120) | None = None
    category: Category | None = None
    color: Color | None = None
    description: _text(10, 2000) | None = None
    city: _text(2, 100) | None = None
    approximate_location: _text(0, 200) | None = None
    event_date: date | None = None
    contact_consent: bool | None = None
    contact_method: ContactMethod | None = None
    contact_value: _text(3, 100) | None = None


class StatusUpdate(BaseModel):
    """PATCH /listings/{id}/status body. The only allowed transition is ACTIVE -> RETURNED."""

    model_config = ConfigDict(extra="forbid")

    status: Literal["RETURNED"]


class ListingSummary(BaseModel):
    """Item of GET /listings. Never carries contact data (master plan 5.2)."""

    id: UUID
    type: ListingType
    title: str
    category: Category
    color: Color | None
    city: str
    event_date: date | None
    status: ListingStatus
    photo_url: str | None
    created_at: datetime


class ListingDetails(ListingSummary):
    """GET /listings/{id}. Contact only when the author consented; owner is never exposed."""

    description: str
    approximate_location: str | None
    contact_method: ContactMethod | None
    contact_value: str | None
    updated_at: datetime


class MatchReason(StrEnum):
    CATEGORY = "category"
    COLOR = "color"
    CITY = "city"
    DATE = "date"
    WORDS = "words"


class ListingMatch(BaseModel):
    """GET /listings/{id}/matches item: a likely counterpart listing and its score (0-100)."""

    listing: ListingSummary
    score: int
    reasons: list[MatchReason]


T = TypeVar("T")


class Page(BaseModel, Generic[T]):
    """Paginated response (master plan 5.2): items, total, page, page_size."""

    items: list[T]
    total: int
    page: int
    page_size: int
