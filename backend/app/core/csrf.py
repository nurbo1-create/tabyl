"""CSRF protection for cookie sessions (BE-03, master plan 5.1, 11.2).

Two independent checks on every state-changing request (POST, PUT, PATCH, DELETE):

1. **Origin check.** If the browser sends ``Origin`` (it always does for
   cross-site requests), it must be the API's own origin (same host the request
   was sent to — the Vite proxy keeps the browser on one origin) or one of
   ``TABYL_ALLOWED_ORIGINS``. ``Origin: null`` is refused.
2. **Double-submit token.** The ``tabyl_csrf`` cookie (random, *not* HttpOnly,
   SameSite=Lax) must be echoed in the ``X-CSRF-Token`` header. Another site
   cannot read our cookie, so it cannot forge the header.

Any request without a valid CSRF cookie gets a fresh one on its response, and
``GET /api/v1/auth/csrf`` returns the token for clients that need it first.
A guest's very first ``GET /api/v1/auth/me`` therefore already carries the
cookie, so login and registration work. Login and logout rotate the token.
"""

import re
import secrets
from urllib.parse import urlsplit

from fastapi import Request, Response
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint

from app.core.config import Settings

UNSAFE_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})
TOKEN_RE = re.compile(r"^[A-Za-z0-9_-]{43}$")  # secrets.token_urlsafe(32)

CSRF_FAILED = "CSRF token missing or invalid"
ORIGIN_FAILED = "Origin not allowed"


def new_csrf_token() -> str:
    return secrets.token_urlsafe(32)


def _valid(token: str | None) -> bool:
    return bool(token) and TOKEN_RE.fullmatch(token) is not None


def origin_allowed(origin: str, host: str | None, settings: Settings) -> bool:
    if origin == "null":
        return False
    if origin.rstrip("/") in settings.effective_allowed_origins:
        return True
    parts = urlsplit(origin)
    return bool(host) and parts.scheme in {"http", "https"} and parts.netloc == host


class CSRFMiddleware(BaseHTTPMiddleware):
    def __init__(self, app, settings: Settings) -> None:
        super().__init__(app)
        self.settings = settings

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        s = self.settings
        cookie = request.cookies.get(s.csrf_cookie_name)
        has_cookie = _valid(cookie)
        token = cookie if has_cookie else new_csrf_token()
        request.state.csrf_token = token

        if request.method in UNSAFE_METHODS:
            origin = request.headers.get("origin")
            if origin is not None and not origin_allowed(origin, request.headers.get("host"), s):
                return self._reject(ORIGIN_FAILED, token, has_cookie)
            header = request.headers.get(s.csrf_header_name)
            if not (has_cookie and header and secrets.compare_digest(header, cookie)):
                return self._reject(CSRF_FAILED, token, has_cookie)

        response = await call_next(request)
        rotated = any(
            value.startswith(f"{s.csrf_cookie_name}=")
            for value in response.headers.getlist("set-cookie")
        )
        if not has_cookie and not rotated:
            self._set_cookie(response, token)
        return response

    def _reject(self, detail: str, token: str, has_cookie: bool) -> Response:
        response = JSONResponse(status_code=403, content={"detail": detail})
        if not has_cookie:  # give the client a token so the retry can succeed
            self._set_cookie(response, token)
        return response

    def _set_cookie(self, response: Response, token: str) -> None:
        set_csrf_cookie(response, self.settings, token)


def set_csrf_cookie(response: Response, settings: Settings, token: str) -> None:
    response.set_cookie(
        key=settings.csrf_cookie_name,
        value=token,
        path="/",
        httponly=False,  # the frontend must read it to echo it in the header
        secure=settings.cookie_secure,
        samesite="lax",
    )


def rotate_csrf_token(response: Response, settings: Settings) -> str:
    """New token after login/logout, so a token seen before is useless afterwards."""
    token = new_csrf_token()
    set_csrf_cookie(response, settings, token)
    return token
