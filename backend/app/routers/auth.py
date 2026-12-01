"""/api/v1/auth — register, login, logout, me (BE-02, master plan 5.1).

The session lives only in an HttpOnly cookie; JSON responses never carry the
token, the password hash or (except /me) the email.

CSRF (BE-03) is enforced for every POST by core/csrf.py; GET /auth/csrf hands
the token to clients. /auth/login is rate limited per email and per address.
"""

from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel

from app.core.config import Settings
from app.core.csrf import rotate_csrf_token
from app.core.deps import CurrentUser, get_auth_service, get_settings_dep, session_token
from app.core.rate_limit import LoginRateLimiter
from app.schemas.auth import LoginRequest, RegisterRequest, UserMe, UserPublic
from app.services.auth_service import AuthService, EmailAlreadyRegistered, InvalidCredentials

router = APIRouter(prefix="/auth", tags=["auth"])

EMAIL_TAKEN = "Email is already registered"
INVALID_CREDENTIALS = "Invalid email or password"
TOO_MANY_ATTEMPTS = "Too many login attempts, try again later"

AuthDep = Annotated[AuthService, Depends(get_auth_service)]
SettingsDep = Annotated[Settings, Depends(get_settings_dep)]
TokenDep = Annotated[str | None, Depends(session_token)]


def _set_session_cookie(
    response: Response, settings: Settings, token: str, expires_at: datetime
) -> None:
    response.set_cookie(
        key=settings.session_cookie_name,
        value=token,
        max_age=settings.session_ttl_days * 24 * 3600,
        expires=expires_at,
        path="/",
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
    )


def _clear_session_cookie(response: Response, settings: Settings) -> None:
    response.delete_cookie(
        key=settings.session_cookie_name,
        path="/",
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
    )


@router.post(
    "/register",
    status_code=status.HTTP_201_CREATED,
    response_model=UserPublic,
    summary="Create an account (does not sign in)",
    responses={409: {"description": EMAIL_TAKEN}},
)
def register(body: RegisterRequest, auth: AuthDep) -> UserPublic:
    try:
        user = auth.register(body.display_name, body.email, body.password)
    except EmailAlreadyRegistered:
        raise HTTPException(status.HTTP_409_CONFLICT, detail=EMAIL_TAKEN) from None
    return UserPublic.model_validate(user, from_attributes=True)


@router.post(
    "/login",
    response_model=UserPublic,
    summary="Sign in; sets the HttpOnly session cookie",
    responses={
        401: {"description": INVALID_CREDENTIALS},
        429: {"description": TOO_MANY_ATTEMPTS},
    },
)
def login(
    body: LoginRequest,
    request: Request,
    response: Response,
    auth: AuthDep,
    settings: SettingsDep,
) -> UserPublic:
    limiter: LoginRateLimiter = request.app.state.login_limiter
    ip = request.client.host if request.client else "unknown"
    wait = limiter.retry_after(body.email, ip)
    if wait is not None:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            detail=TOO_MANY_ATTEMPTS,
            headers={"Retry-After": str(wait)},
        )
    try:
        user, session = auth.login(body.email, body.password)
    except InvalidCredentials:
        limiter.record_failure(body.email, ip)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail=INVALID_CREDENTIALS) from None
    limiter.record_success(body.email)
    _set_session_cookie(response, settings, session.token, session.expires_at)
    rotate_csrf_token(response, settings)
    return UserPublic.model_validate(user, from_attributes=True)


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Sign out; invalidates the session on the server",
)
def logout(auth: AuthDep, settings: SettingsDep, token: TokenDep) -> Response:
    auth.logout(token)
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    _clear_session_cookie(response, settings)
    rotate_csrf_token(response, settings)
    return response


@router.get(
    "/me",
    response_model=UserMe,
    summary="Current user (401 without a valid session)",
    responses={401: {"description": "Not authenticated"}},
)
def me(user: CurrentUser) -> UserMe:
    return UserMe.model_validate(user, from_attributes=True)


class CsrfToken(BaseModel):
    csrf_token: str


@router.get(
    "/csrf",
    response_model=CsrfToken,
    summary="CSRF token to send as X-CSRF-Token (also set as the tabyl_csrf cookie)",
)
def csrf(request: Request) -> CsrfToken:
    return CsrfToken(csrf_token=request.state.csrf_token)
