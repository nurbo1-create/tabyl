# Tabyl — backend

FastAPI + Pydantic v2 (Python 3.11+). Owner: Абыл (master plan, section 8.B).

## Commands

```bash
cd backend
python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -e ".[dev]"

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
| `/api/v1/...` | API endpoints (auth and listings arrive with BE-02..BE-07) |

## Settings

Read from environment variables with the `TABYL_` prefix (or a local `.env`, which is git-ignored):

| Variable | Default | Meaning |
|---|---|---|
| `TABYL_ENV` | `development` | `development`, `test` or `production`; production hides `/docs` |

## Error format

Every error body is `{"detail": ...}`: a string for HTTP errors, a list of `{loc, msg, type}`
for validation errors (422). Submitted values are not echoed back, and unexpected errors return
a plain `500 {"detail": "Internal server error"}` without a stack trace.

## Structure

```text
app/
  main.py      create_app(): routers, error handlers, docs
  core/        settings, error handling (auth helpers come with BE-02/03)
  routers/     health.py (/health), api.py (/api/v1 root router)
  schemas/     Pydantic request/response models — agreed with Нурбек
  services/    business logic
  media/       image validation and storage (BE-07)
tests/         pytest + httpx (FastAPI TestClient)
```

ORM models, the DB session and Alembic migrations (`app/models`, `app/db`, `alembic/`) belong to
Нурбек (master plan, section 8.C).
