"""/api/v1/listings — create and read listings (BE-04, master plan 5.2).

Route order matters: GET /listings/mine is declared before
GET /listings/{listing_id} (master plan 5.2).

Photos (BE-07): POST /listings/{id}/photo stores one cleaned image per listing;
files are served by GET /media/{name} (routers/media.py).

CSRF (BE-03) for POST and PATCH is enforced by core/csrf.py.
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile, status

from app.core.config import Settings
from app.core.deps import CurrentUser, OptionalUser, get_listings_service, get_settings_dep
from app.media.images import ImageTooLarge, UnsupportedImage, clean_image
from app.media.storage import MediaStorage
from app.schemas.listings import (
    Category,
    ListingCreate,
    ListingDetails,
    ListingSummary,
    ListingType,
    Page,
    StatusUpdate,
)
from app.services.listings_service import (
    EventDateInFuture,
    ListingNotFound,
    ListingsService,
    NotListingOwner,
)
from app.services.storage import ListingRecord

router = APIRouter(prefix="/listings", tags=["listings"])

LISTING_NOT_FOUND = "Listing not found"
FUTURE_DATE = "event_date cannot be in the future"
NOT_OWNER = "Only the author can change this listing"
IMAGE_TOO_LARGE = "Image is larger than 5 MiB"
UNSUPPORTED_IMAGE = "Unsupported image: use JPEG, PNG or WebP"

PageParam = Annotated[int, Query(ge=1)]
PageSizeParam = Annotated[int, Query(ge=1, le=50)]

ListingsDep = Annotated[ListingsService, Depends(get_listings_service)]


def photo_url(listing: ListingRecord) -> str | None:
    # Served through the backend /media route (BE-07); never the container path.
    return f"/media/{listing.photo_path}" if listing.photo_path else None


def _blank_to_none(value: str | None) -> str | None:
    value = value.strip() if value else None
    return value or None


def to_summary(listing: ListingRecord) -> ListingSummary:
    return ListingSummary(
        id=listing.id,
        type=listing.type,
        title=listing.title,
        category=listing.category,
        city=listing.city,
        status=listing.status,
        photo_url=photo_url(listing),
        created_at=listing.created_at,
    )


def to_details(listing: ListingRecord) -> ListingDetails:
    return ListingDetails(
        id=listing.id,
        type=listing.type,
        title=listing.title,
        category=listing.category,
        city=listing.city,
        status=listing.status,
        photo_url=photo_url(listing),
        created_at=listing.created_at,
        description=listing.description,
        approximate_location=listing.approximate_location,
        event_date=listing.event_date,
        contact_method=listing.contact_method if listing.contact_consent else None,
        contact_value=listing.contact_value if listing.contact_consent else None,
        updated_at=listing.updated_at,
    )


@router.get(
    "",
    response_model=Page[ListingSummary],
    summary="Public catalog: ACTIVE listings, newest first, with search and filters",
)
def list_listings(
    listings: ListingsDep,
    q: Annotated[
        str | None,
        Query(max_length=100, description="Case-insensitive text in title or description"),
    ] = None,
    type: Annotated[ListingType | None, Query()] = None,
    category: Annotated[Category | None, Query()] = None,
    city: Annotated[str | None, Query(max_length=100, description="Exact city, any case")] = None,
    page: PageParam = 1,
    page_size: PageSizeParam = 20,
) -> Page[ListingSummary]:
    items, total = listings.search_active(
        q=_blank_to_none(q),
        type=type,
        category=category,
        city=_blank_to_none(city),
        page=page,
        page_size=page_size,
    )
    # Catalog items never carry contact data (master plan 5.2).
    return Page(
        items=[to_summary(item) for item in items], total=total, page=page, page_size=page_size
    )


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=ListingDetails,
    summary="Create a LOST or FOUND listing (sign-in required)",
    responses={401: {"description": "Not authenticated"}},
)
def create_listing(body: ListingCreate, user: CurrentUser, listings: ListingsDep) -> ListingDetails:
    try:
        listing = listings.create(user.id, body)
    except EventDateInFuture:
        raise HTTPException(422, detail=FUTURE_DATE) from None
    return to_details(listing)


@router.get(
    "/mine",
    response_model=Page[ListingSummary],
    summary="My listings, ACTIVE and RETURNED, newest first (sign-in required)",
    responses={401: {"description": "Not authenticated"}},
)
def my_listings(
    user: CurrentUser,
    listings: ListingsDep,
    page: PageParam = 1,
    page_size: PageSizeParam = 20,
) -> Page[ListingSummary]:
    items, total = listings.search_mine(user.id, page=page, page_size=page_size)
    return Page(
        items=[to_summary(item) for item in items], total=total, page=page, page_size=page_size
    )


def _parse_id(listing_id: str) -> UUID:
    try:
        return UUID(listing_id)
    except ValueError:
        # A malformed id is just a listing that does not exist.
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=LISTING_NOT_FOUND) from None


@router.get(
    "/{listing_id}",
    response_model=ListingDetails,
    summary="Listing details (RETURNED only for the author)",
    responses={404: {"description": LISTING_NOT_FOUND}},
)
def get_listing(listing_id: str, viewer: OptionalUser, listings: ListingsDep) -> ListingDetails:
    try:
        listing = listings.get_visible(_parse_id(listing_id), viewer.id if viewer else None)
    except ListingNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=LISTING_NOT_FOUND) from None
    return to_details(listing)


@router.patch(
    "/{listing_id}/status",
    response_model=ListingDetails,
    summary="Mark my listing as returned to its owner (idempotent)",
    responses={
        401: {"description": "Not authenticated"},
        403: {"description": NOT_OWNER},
        404: {"description": LISTING_NOT_FOUND},
    },
)
def update_status(
    listing_id: str, body: StatusUpdate, user: CurrentUser, listings: ListingsDep
) -> ListingDetails:
    try:
        listing = listings.mark_returned(_parse_id(listing_id), user.id)
    except ListingNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=LISTING_NOT_FOUND) from None
    except NotListingOwner:
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail=NOT_OWNER) from None
    return to_details(listing)


@router.post(
    "/{listing_id}/photo",
    response_model=ListingDetails,
    summary="Upload or replace the listing photo (author only; JPEG/PNG/WebP, max 5 MiB)",
    responses={
        401: {"description": "Not authenticated"},
        403: {"description": NOT_OWNER},
        404: {"description": LISTING_NOT_FOUND},
        413: {"description": IMAGE_TOO_LARGE},
        415: {"description": UNSUPPORTED_IMAGE},
    },
)
def upload_photo(
    listing_id: str,
    request: Request,
    user: CurrentUser,
    listings: ListingsDep,
    settings: Annotated[Settings, Depends(get_settings_dep)],
    image: Annotated[UploadFile, File(description="JPEG, PNG or WebP, at most 5 MiB")],
) -> ListingDetails:
    try:
        listing = listings.require_owned(_parse_id(listing_id), user.id)
    except ListingNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=LISTING_NOT_FOUND) from None
    except NotListingOwner:
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail=NOT_OWNER) from None

    # Read at most one byte over the limit: never buffer an arbitrarily large upload.
    raw = image.file.read(settings.max_photo_bytes + 1)
    try:
        cleaned = clean_image(raw, settings.max_photo_bytes)
    except ImageTooLarge:
        raise HTTPException(413, detail=IMAGE_TOO_LARGE) from None
    except UnsupportedImage:
        raise HTTPException(415, detail=UNSUPPORTED_IMAGE) from None

    storage: MediaStorage = request.app.state.media_storage
    name = storage.save(cleaned.data, cleaned.extension)
    try:
        updated, old_name = listings.set_photo(listing, name)
    except BaseException:
        storage.delete(name)  # nothing half-saved (master plan 2.3)
        raise
    storage.delete(old_name)
    return to_details(updated)
