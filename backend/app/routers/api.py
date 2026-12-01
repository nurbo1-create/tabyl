"""Root router for /api/v1.

Feature routers are included here as they land:

* BE-02/03 — ``auth``: /auth/register, /auth/login, /auth/logout, /auth/me
* BE-04..07 — ``listings``: /listings, /listings/mine, /listings/{id}, photo, status

Note for BE-06: declare /listings/mine before /listings/{id} (master plan 5.2).
"""

from fastapi import APIRouter

from app.routers import auth, listings

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(listings.router)
