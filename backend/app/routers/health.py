"""GET /health — liveness check for Docker/CI. Outside /api/v1 (master plan 5).

Returns no secrets, configuration or environment details (master plan 11.2).
"""

from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel

from app import __version__

router = APIRouter(tags=["health"])


class HealthResponse(BaseModel):
    status: Literal["ok"]
    version: str


@router.get("/health", response_model=HealthResponse, summary="Service liveness")
def health() -> HealthResponse:
    return HealthResponse(status="ok", version=__version__)
