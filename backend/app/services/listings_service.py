"""Create and read listings (BE-04, master plan 2.3, 5.2, US-03/US-04/US-08)."""

from collections.abc import Callable
from dataclasses import replace
from datetime import date, datetime, timedelta
from uuid import UUID, uuid4

from pydantic import ValidationError

from app.schemas.listings import (
    Category,
    Color,
    ListingCreate,
    ListingStatus,
    ListingType,
    ListingUpdate,
    SortOrder,
)
from app.services.matching import Match, best_matches
from app.services.storage import ListingFilter, ListingRecord, ListingRepository

# Dates are entered by people in Kazakhstan (UTC+5); "today" is judged there.
KZ_OFFSET = timedelta(hours=5)


# Newest counterparts considered by matching; enough for a campus-sized catalog.
MATCH_CANDIDATES = 1000


class EventDateInFuture(Exception):
    pass


class ListingNotFound(Exception):
    pass


class NotListingOwner(Exception):
    pass


class InvalidListingUpdate(Exception):
    """The listing after applying a PATCH breaks a ListingCreate rule."""

    def __init__(self, errors: list) -> None:
        super().__init__("invalid listing update")
        self.errors = errors


# Fields a PATCH may change; status, owner, photo and dates are not editable here.
EDITABLE_FIELDS = (
    "type",
    "title",
    "category",
    "color",
    "description",
    "city",
    "approximate_location",
    "event_date",
    "contact_consent",
    "contact_method",
    "contact_value",
)


class ListingsService:
    def __init__(self, listings: ListingRepository, clock: Callable[[], datetime]) -> None:
        self._listings = listings
        self._now = clock

    def today_in_kazakhstan(self) -> date:
        return (self._now() + KZ_OFFSET).date()

    def create(self, owner_id: UUID, data: ListingCreate) -> ListingRecord:
        if data.event_date and data.event_date > self.today_in_kazakhstan():
            raise EventDateInFuture
        now = self._now()
        consent = data.contact_consent
        listing = ListingRecord(
            id=uuid4(),
            owner_id=owner_id,
            type=data.type.value,
            status=ListingStatus.ACTIVE.value,
            title=data.title,
            description=data.description,
            category=data.category.value,
            color=data.color.value if data.color else None,
            city=data.city,
            approximate_location=data.approximate_location,
            event_date=data.event_date,
            # Stored only with explicit consent (2.3); the registration email is never used.
            contact_method=data.contact_method.value if consent and data.contact_method else None,
            contact_value=data.contact_value if consent else None,
            contact_consent=consent,
            photo_path=None,  # BE-07
            created_at=now,
            updated_at=now,
        )
        self._listings.add_listing(listing)
        return listing

    def get_visible(self, listing_id: UUID, viewer_id: UUID | None) -> ListingRecord:
        """ACTIVE listings are public; RETURNED ones only for their author (5.2).

        Everyone else gets "not found", so closed listings do not leak.
        """
        listing = self._listings.get_listing(listing_id)
        if listing is None or listing.deleted_at is not None:  # soft-deleted = gone (#40)
            raise ListingNotFound
        if listing.status != ListingStatus.ACTIVE and listing.owner_id != viewer_id:
            raise ListingNotFound
        return listing

    def search_active(
        self,
        *,
        q: str | None,
        type: ListingType | None,
        category: Category | None,
        city: str | None,
        page: int,
        page_size: int,
        color: Color | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
        sort: SortOrder = SortOrder.NEWEST,
    ) -> tuple[list[ListingRecord], int]:
        """Public catalog: ACTIVE only (US-06, US-07; Lab 5 WBS 1.4)."""
        where = ListingFilter(
            status=ListingStatus.ACTIVE.value,
            type=type.value if type else None,
            category=category.value if category else None,
            city=city,
            q=q,
            color=color.value if color else None,
            date_from=date_from,
            date_to=date_to,
            sort=sort.value,
        )
        return self._listings.search_listings(where, (page - 1) * page_size, page_size)

    def active_cities(self) -> list[str]:
        """Cities that have ACTIVE listings, for the catalog city filter."""
        return self._listings.list_cities(ListingStatus.ACTIVE.value)

    def matches(self, listing_id: UUID, viewer_id: UUID | None) -> list[Match]:
        """Smart Matching (Lab 5 WBS 1.5): likely counterparts among ACTIVE listings."""
        listing = self.get_visible(listing_id, viewer_id)
        opposite = ListingType.FOUND if listing.type == ListingType.LOST else ListingType.LOST
        where = ListingFilter(status=ListingStatus.ACTIVE.value, type=opposite.value)
        candidates, _ = self._listings.search_listings(where, 0, MATCH_CANDIDATES)
        return best_matches(listing, candidates)

    def search_mine(
        self, owner_id: UUID, *, page: int, page_size: int
    ) -> tuple[list[ListingRecord], int]:
        """The author's own listings, ACTIVE and RETURNED, newest first (US-09)."""
        where = ListingFilter(owner_id=owner_id)
        return self._listings.search_listings(where, (page - 1) * page_size, page_size)

    def mark_returned(self, listing_id: UUID, user_id: UUID) -> ListingRecord:
        """ACTIVE -> RETURNED, author only (US-10, 2.3).

        Idempotent: an already returned listing is returned unchanged (no new
        updated_at). A non-author gets NotListingOwner for a public listing and
        ListingNotFound for a closed one, so closed listings do not leak.
        """
        listing = self.require_owned(listing_id, user_id)
        if listing.status == ListingStatus.RETURNED:
            return listing
        updated = replace(listing, status=ListingStatus.RETURNED.value, updated_at=self._now())
        self._listings.update_listing(updated)
        return updated

    def require_owned(self, listing_id: UUID, user_id: UUID) -> ListingRecord:
        """The listing if ``user_id`` is its author.

        Non-authors get NotListingOwner for a public listing and ListingNotFound
        for a closed or unknown one, so closed listings do not leak.
        """
        listing = self.get_visible(listing_id, user_id)
        if listing.owner_id != user_id:
            raise NotListingOwner
        return listing

    def set_photo(
        self, listing: ListingRecord, photo_path: str
    ) -> tuple[ListingRecord, str | None]:
        """Attach a stored photo (one per listing, 5.2). Returns the update and the old path."""
        updated = replace(listing, photo_path=photo_path, updated_at=self._now())
        self._listings.update_listing(updated)
        return updated, listing.photo_path

    def update(self, listing_id: UUID, user_id: UUID, patch: ListingUpdate) -> ListingRecord:
        """Edit my listing (FR-16, #40). Author only, same rules as on creation."""
        listing = self.require_owned(listing_id, user_id)
        changes = patch.model_dump(exclude_unset=True)
        if not changes:
            return listing
        current = {name: getattr(listing, name) for name in EDITABLE_FIELDS}
        merged = {**current, **changes}
        if changes.get("contact_consent") is False:
            # Withdrawing consent removes the published contact unless it is sent explicitly.
            if "contact_method" not in changes:
                merged["contact_method"] = None
            if "contact_value" not in changes:
                merged["contact_value"] = None
        try:
            data = ListingCreate.model_validate(merged)
        except ValidationError as exc:
            raise InvalidListingUpdate(exc.errors()) from None
        if "event_date" in changes and data.event_date:
            if data.event_date > self.today_in_kazakhstan():
                raise EventDateInFuture
        consent = data.contact_consent
        updated = replace(
            listing,
            type=data.type.value,
            title=data.title,
            category=data.category.value,
            color=data.color.value if data.color else None,
            description=data.description,
            city=data.city,
            approximate_location=data.approximate_location,
            event_date=data.event_date,
            contact_consent=consent,
            contact_method=data.contact_method.value if consent and data.contact_method else None,
            contact_value=data.contact_value if consent else None,
        )
        if updated == listing:
            return listing  # nothing really changed: keep updated_at
        updated = replace(updated, updated_at=self._now())
        self._listings.update_listing(updated)
        return updated

    def delete(self, listing_id: UUID, user_id: UUID) -> str | None:
        """Soft delete (FR-16, #40): the row stays with deleted_at, but the listing
        disappears from the catalog, my listings, details and matches. Author only.
        Returns the photo file name so the caller can remove the file."""
        listing = self.require_owned(listing_id, user_id)
        now = self._now()
        self._listings.update_listing(
            replace(listing, deleted_at=now, updated_at=now, photo_path=None)
        )
        return listing.photo_path
