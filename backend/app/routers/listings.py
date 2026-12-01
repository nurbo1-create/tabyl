"""/api/v1/listings — create and read listings (BE-04, master plan 5.2).

Route order matters: when BE-06 adds GET /listings/mine it must be declared
before GET /listings/{listing_id} (master plan 5.2).

TODO(BE-03): CSRF token + Origin check on POST.
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.deps import CurrentUser, OptionalUser, get_listings_service
from app.schemas.listings import ListingCreate, ListingDetails
from app.services.listings_service import EventDateInFuture, ListingNotFound, ListingsService
from app.services.storage import ListingRecord

router = APIRouter(prefix="/listings", tags=["listings"])

LISTING_NOT_FOUND = "Listing not found"
FUTURE_DATE = "event_date cannot be in the future"

ListingsDep = Annotated[ListingsService, Depends(get_listings_service)]


def photo_url(listing: ListingRecord) -> str | None:
    # Served through the backend /media route (BE-07); never the container path.
    return f"/media/{listing.photo_path}" if listing.photo_path else None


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
    "/{listing_id}",
    response_model=ListingDetails,
    summary="Listing details (RETURNED only for the author)",
    responses={404: {"description": LISTING_NOT_FOUND}},
)
def get_listing(listing_id: str, viewer: OptionalUser, listings: ListingsDep) -> ListingDetails:
    try:
        parsed_id = UUID(listing_id)
    except ValueError:
        # A malformed id is just a listing that does not exist.
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=LISTING_NOT_FOUND) from None
    try:
        listing = listings.get_visible(parsed_id, viewer.id if viewer else None)
    except ListingNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=LISTING_NOT_FOUND) from None
    return to_details(listing)
