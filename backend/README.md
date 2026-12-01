# Tabyl — backend

FastAPI + Pydantic v2 (Python 3.11+). Owner: Абыл (master plan, section 8.B).

**API contract:** [`docs/api-contract.md`](../docs/api-contract.md) — endpoints, fields, errors and real
examples. `tests/test_api_contract_doc.py` fails if an endpoint is added or removed without updating it.

## Commands

```bash
cd backend
python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -e ".[dev]"

alembic upgrade head                        # create/update the SQLite database (tabyl.sqlite3)
uvicorn app.main:app --reload --port 8000   # API on http://localhost:8000
pytest                                       # API tests
ruff check .                                 # lint
```

With the backend on port 8000, `npm run dev` in `frontend/` proxies `/api` and `/media` to it.

| URL | What |
|---|---|
| `GET /health` | Liveness check, `{"status": "ok", "version": "0.1.0"}`, outside `/api/v1` |
| `/docs` | Swagger UI, the live API contract (hidden when `TABYL_ENV=production`) |
| `/openapi.json` | OpenAPI schema |
| `POST /api/v1/auth/register` | `{display_name, email, password}` → `201` public User (does not sign in) |
| `POST /api/v1/auth/login` | `{email, password}` → `200` public User + HttpOnly session cookie |
| `POST /api/v1/auth/logout` | `204`, session revoked on the server |
| `GET /api/v1/auth/me` | `200` User with own `email`, or `401` |
| `GET /api/v1/auth/csrf` | `{"csrf_token": ...}` and the `tabyl_csrf` cookie |
| `POST /api/v1/listings` | Create a `LOST`/`FOUND` listing (sign-in required) → `201` details |
| `GET /api/v1/listings/{id}` | Details; `RETURNED` only for the author, else `404` |
| `GET /api/v1/listings` | Public catalog: `ACTIVE` only, newest first; `q` (title/description, any case), `type`, `category`, `city` (exact, any case), `page` ≥ 1, `page_size` 1–50 (default 20); no contact data in items |
| `GET /api/v1/listings/mine` | My listings, `ACTIVE` and `RETURNED`, newest first, same paging (sign-in required) |
| `PATCH /api/v1/listings/{id}/status` | `{"status": "RETURNED"}` — author only (`403` for others, `404` if closed or unknown); idempotent |
| `POST /api/v1/listings/{id}/photo` | `multipart/form-data`, field `image`: upload/replace the single photo, author only → `200` details with `photo_url`; `413` over 5 MiB, `415` not a real JPEG/PNG/WebP |
| `GET /media/{name}` | Serves a stored photo (outside `/api/v1`, proxied by Vite like `/api`) |

### Photos (master plan 6.3)

- The type is read from the real bytes (Pillow), not from the file name or `Content-Type`.
- Only JPEG, PNG, WebP; max 5 MiB (checked before decoding); pixel cap against decompression bombs.
- The image is re-encoded from pixels: **EXIF/GPS and all other metadata are removed**; the EXIF
  orientation is applied first so photos stay upright.
- Stored under a random UUID name in `TABYL_MEDIA_DIR` (default `./media`, git-ignored);
  the user's file name and the container path never appear in the API.
- Replacing a photo deletes the old file; a failed upload saves nothing.
- Local folder / Docker volume is **demo storage only**, not production storage.

### Listing rules (master plan 2.3, 5.3)

- Contact (`contact_method` + `contact_value`) is accepted **only** with `contact_consent=true`;
  sending it without consent is a `422`. The registration email is never published.
- Contact format must match the method (Telegram `@handle`, email, phone) — same patterns as the
  frontend form.
- `event_date` cannot be later than today in Kazakhstan (UTC+5).
- The owner id is never returned.

## Settings

Read from environment variables with the `TABYL_` prefix (or a local `.env`, which is git-ignored):

| Variable | Default | Meaning |
|---|---|---|
| `TABYL_ENV` | `development` | `development`, `test` or `production`; production hides `/docs`; the session cookie is `Secure` everywhere except `development` |
| `TABYL_SESSION_TTL_DAYS` | `7` | Session lifetime |
| `TABYL_ALLOWED_ORIGINS` | `[]` | Extra origins allowed for state-changing requests (JSON list); same origin always allowed; never `*` |
| `TABYL_LOGIN_MAX_FAILURES` / `_PER_IP` / `TABYL_LOGIN_WINDOW_MINUTES` | `5` / `20` / `15` | Login rate limit |
| `TABYL_MEDIA_DIR` | `media` | Folder for listing photos (`/app/media` in the Docker image) |
| `TABYL_MAX_PHOTO_BYTES` | `5242880` | Photo size limit (5 MiB) |

## Auth and sessions

- Passwords: Argon2 hashes only (`argon2-cffi`).
- Session: random opaque token in the `tabyl_session` cookie (`HttpOnly`, `SameSite=Lax`, `Path=/`,
  `Secure` outside development, 7 days). Storage keeps only its SHA-256 hash.
- Logout revokes the session on the server, so an old cookie stops working.
- Wrong password and unknown email return the same `401 Invalid email or password`.
- **CSRF (BE-03):** every `POST`/`PUT`/`PATCH`/`DELETE` needs the `tabyl_csrf` cookie value echoed in
  the `X-CSRF-Token` header (double submit; the cookie is readable, `SameSite=Lax`), and a browser
  `Origin` must be the API's own origin or one of `TABYL_ALLOWED_ORIGINS` (`Origin: null` refused).
  Failures → `403 CSRF token missing or invalid` / `403 Origin not allowed`.
  `GET /api/v1/auth/csrf` returns the token; any response sets the cookie if it is missing, so a
  guest's first `GET /api/v1/auth/me` already has it. Login and logout issue a **new** token.
  In development `http://localhost:5173` and `http://127.0.0.1:5173` are allowed origins.
  The frontend client (`frontend/src/api/http.ts`) does this automatically.
- **Login rate limit (BE-03):** 5 failed logins per email or 20 per client address within 15 minutes →
  `429 Too many login attempts, try again later` with `Retry-After`; while locked even the right
  password waits. A successful login clears the email's counter. In memory, per process (demo).

## Storage

By default the API stores everything in **SQLite** through Нурбек's repositories
(`app/db`, DB-04) — data survives restarts. Apply migrations first (`alembic upgrade head`);
if the tables are missing the API refuses to start with that hint instead of answering 500.

| Variable | Default | Meaning |
|---|---|---|
| `TABYL_STORAGE` | `sqlite` | `sqlite` or `memory` (in-process test double, lost on restart) |
| `TABYL_DATABASE_URL` | `sqlite:///./tabyl.sqlite3` | same default as `alembic/env.py`; Docker uses `/app/data/tabyl.sqlite3` |

The Docker image runs `alembic upgrade head` before `uvicorn`. Mount volumes on `/app/data`
(database) and `/app/media` (photos).

Tests run every API test **twice** — on the in-memory store and on a real migrated SQLite file —
and `tests/test_sqlite_integration.py` checks that a user, session and listing survive a restart.

## In-memory store (TEST DOUBLE)

With `TABYL_STORAGE=memory` users, sessions and listings live in
`app/services/storage.py::InMemoryStore` — in process memory, **lost on restart**. Services depend
only on the `UserRepository` / `SessionRepository` / `ListingRepository` protocols, whose fields follow master plan 6.1,
so the database implementation plugs in without changing routers.

## Error format

Every error body is `{"detail": ...}`: a string for HTTP errors, a list of `{loc, msg, type}`
for validation errors (422). Submitted values are not echoed back, and unexpected errors return
a plain `500 {"detail": "Internal server error"}` without a stack trace.

## Structure

```text
app/
  main.py      create_app(): routers, error handlers, docs
  core/        settings, errors, auth.py (Argon2, session tokens), csrf.py, rate_limit.py, deps.py
  routers/     health.py (/health), media.py (/media), api.py (/api/v1), auth.py, listings.py
  schemas/     Pydantic request/response models — agreed with Нурбек
  services/    business logic: auth_service.py, listings_service.py, storage.py (protocols + TEST DOUBLE)
  media/       images.py (validate, strip EXIF), storage.py (UUID files on disk)
tests/         pytest + httpx (FastAPI TestClient)
```

ORM models, the DB session and Alembic migrations (`app/models`, `app/db`, `alembic/`) belong to
Нурбек (master plan, section 8.C).
