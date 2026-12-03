"""/api/v1/listings — create and read listings (BE-04, master plan 5.2).

Route order matters: GET /listings/mine is declared before
GET /listings/{listing_id} (master plan 5.2).

Photos (BE-07): POST /listings/{id}/photo stores one cleaned image per listing;
files are served by GET /media/{name} (routers/media.py).

CSRF (BE-03) for POST and PATCH is enforced by core/csrf.py.
"""

from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    Query,
    Request,
    Response,
    UploadFile,
    status,
)
from fastapi.exceptions import RequestValidationError

from app.core.config import Settings
from app.core.deps import CurrentUser, OptionalUser, get_listings_service, get_settings_dep
from app.media.images import ImageTooLarge, UnsupportedImage, clean_image
from app.media.storage import MediaStorage
from app.schemas.listings import (
    Category,
    Color,
    ListingCreate,
    ListingDetails,
    ListingMatch,
    ListingSummary,
    ListingType,
    ListingUpdate,
    Page,
    SortOrder,
    StatusUpdate,
)
from app.services.listings_service import (
    EventDateInFuture,
    InvalidListingUpdate,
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
BAD_DATE_RANGE = "date_from must not be later than date_to"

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
        color=listing.color,
        city=listing.city,
        event_date=listing.event_date,
        status=listing.status,
        photo_url=photo_url(listing),
        created_at=listing.created_at,
    )


def to_details(listing: ListingRecord, *, signed_in: bool) -> ListingDetails:
    """Details for the API. The contact is shown only when the author consented **and**
    the viewer is signed in (risk R-D01, ЛЗ 7): guests get ``null`` even in the JSON."""
    show_contact = listing.contact_consent and signed_in
    return ListingDetails(
        id=listing.id,
        type=listing.type,
        title=listing.title,
        category=listing.category,
        color=listing.color,
        city=listing.city,
        event_date=listing.event_date,
        status=listing.status,
        photo_url=photo_url(listing),
        created_at=listing.created_at,
        description=listing.description,
        approximate_location=listing.approximate_location,
        contact_method=listing.contact_method if show_contact else None,
        contact_value=listing.contact_value if show_contact else None,
        updated_at=listing.updated_at,
    )


@router.get(
    "",
    response_model=Page[ListingSummary],
    summary="Public catalog: ACTIVE listings with search, filters and sorting",
    responses={422: {"description": BAD_DATE_RANGE}},
)
def list_listings(
    listings: ListingsDep,
    q: Annotated[
        str | None,
        Query(
            max_length=100,
            description="Case-insensitive text in title, description or approximate location",
        ),
    ] = None,
    type: Annotated[ListingType | None, Query()] = None,
    category: Annotated[Category | None, Query()] = None,
    color: Annotated[Color | None, Query()] = None,
    city: Annotated[str | None, Query(max_length=100, description="Exact city, any case")] = None,
    date_from: Annotated[date | None, Query(description="event_date on or after")] = None,
    date_to: Annotated[date | None, Query(description="event_date on or before")] = None,
    sort: Annotated[SortOrder, Query()] = SortOrder.NEWEST,
    page: PageParam = 1,
    page_size: PageSizeParam = 20,
) -> Page[ListingSummary]:
    if date_from and date_to and date_from > date_to:
        raise HTTPException(422, detail=BAD_DATE_RANGE)
    items, total = listings.search_active(
        q=_blank_to_none(q),
        type=type,
        category=category,
        city=_blank_to_none(city),
        page=page,
        page_size=page_size,
        color=color,
        date_from=date_from,
        date_to=date_to,
        sort=sort,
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
    return to_details(listing, signed_in=True)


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


@router.get(
    "/cities",
    response_model=list[str],
    summary="Cities that have active listings, alphabetically (for the city filter)",
)
def list_cities(listings: ListingsDep) -> list[str]:
    return listings.active_cities()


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
    return to_details(listing, signed_in=viewer is not None)


@router.get(
    "/{listing_id}/matches",
    response_model=list[ListingMatch],
    summary="Smart Matching: up to 5 likely counterparts (LOST <-> FOUND), best first",
    responses={404: {"description": LISTING_NOT_FOUND}},
)
def get_matches(listing_id: str, viewer: OptionalUser, listings: ListingsDep) -> list[ListingMatch]:
    try:
        found = listings.matches(_parse_id(listing_id), viewer.id if viewer else None)
    except ListingNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=LISTING_NOT_FOUND) from None
    return [
        ListingMatch(listing=to_summary(m.listing), score=m.score, reasons=m.reasons) for m in found
    ]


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
    return to_details(listing, signed_in=True)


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
    return to_details(updated, signed_in=True)


@router.patch(
    "/{listing_id}",
    response_model=ListingDetails,
    summary="Edit my listing: any subset of the POST fields (FR-16, author only)",
    responses={
        401: {"description": "Not authenticated"},
        403: {"description": NOT_OWNER},
        404: {"description": LISTING_NOT_FOUND},
    },
)
def update_listing(
    listing_id: str, body: ListingUpdate, user: CurrentUser, listings: ListingsDep
) -> ListingDetails:
    try:
        listing = listings.update(_parse_id(listing_id), user.id, body)
    except ListingNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=LISTING_NOT_FOUND) from None
    except NotListingOwner:
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail=NOT_OWNER) from None
    except EventDateInFuture:
        raise HTTPException(422, detail=FUTURE_DATE) from None
    except InvalidListingUpdate as exc:
        # Same 422 shape as a bad POST body (values are not echoed back).
        raise RequestValidationError(
            [{**err, "loc": ("body", *err.get("loc", ()))} for err in exc.errors]
        ) from None
    return to_details(listing, signed_in=True)


@router.delete(
    "/{listing_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete my listing (soft delete, FR-16, author only)",
    responses={
        401: {"description": "Not authenticated"},
        403: {"description": NOT_OWNER},
        404: {"description": LISTING_NOT_FOUND},
    },
)
def delete_listing(
    listing_id: str, request: Request, user: CurrentUser, listings: ListingsDep
) -> Response:
    try:
        old_photo = listings.delete(_parse_id(listing_id), user.id)
    except ListingNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=LISTING_NOT_FOUND) from None
    except NotListingOwner:
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail=NOT_OWNER) from None
    # The text stays (soft delete), but the photo is removed so it can no longer be fetched.
    storage: MediaStorage = request.app.state.media_storage
    storage.delete(old_photo)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
