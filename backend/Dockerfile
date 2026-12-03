# Tabyl backend image. Compose wiring belongs to OPS-01 (Амир).
FROM python:3.12-slim

# Apply available Debian security updates; the base tag can lag behind them.
RUN apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/*

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

COPY pyproject.toml ./
COPY app ./app
RUN python -m pip install --upgrade pip && python -m pip install . \
    && python -m pip uninstall -y pip
COPY alembic.ini ./
COPY alembic ./alembic

RUN useradd --create-home --uid 10001 tabyl \
    && mkdir -p /app/media /app/data && chown tabyl:tabyl /app/media /app/data
# Listing photos (BE-07). Mount a Docker volume here in Compose (OPS-01).
ENV TABYL_MEDIA_DIR=/app/media \
    TABYL_DATABASE_URL=sqlite:////app/data/tabyl.sqlite3
USER tabyl

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health')"

# TABYL_DEMO_DATA=1 fills an empty database with the synthetic demo catalog (app/db/demo_data.py).
CMD ["sh", "-c", "alembic upgrade head && if [ \"$TABYL_DEMO_DATA\" = 1 ]; then python -m app.db.demo_data --if-empty; fi && exec uvicorn app.main:app --host 0.0.0.0 --port 8000"]
