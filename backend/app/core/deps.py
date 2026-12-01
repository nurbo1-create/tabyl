"""FastAPI dependencies shared by routers."""

from typing import Annotated

from fastapi import Depends, HTTPException, Request, status

from app.core.config import Settings
from app.services.auth_service import AuthService
from app.services.listings_service import ListingsService
from app.services.storage import UserRecord

NOT_AUTHENTICATED = "Not authenticated"


def get_settings_dep(request: Request) -> Settings:
    return request.app.state.settings


def get_auth_service(request: Request) -> AuthService:
    return request.app.state.auth_service


def get_listings_service(request: Request) -> ListingsService:
    return request.app.state.listings_service


def session_token(request: Request) -> str | None:
    settings: Settings = request.app.state.settings
    return request.cookies.get(settings.session_cookie_name)


def get_current_user(
    auth: Annotated[AuthService, Depends(get_auth_service)],
    token: Annotated[str | None, Depends(session_token)],
) -> UserRecord:
    user = auth.user_for_token(token)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=NOT_AUTHENTICATED)
    return user


def get_optional_user(
    auth: Annotated[AuthService, Depends(get_auth_service)],
    token: Annotated[str | None, Depends(session_token)],
) -> UserRecord | None:
    return auth.user_for_token(token)


CurrentUser = Annotated[UserRecord, Depends(get_current_user)]
OptionalUser = Annotated[UserRecord | None, Depends(get_optional_user)]
