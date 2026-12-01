# Tabyl

Tabyl — веб-приложение для поиска потерянных и найденных вещей.

Repository: https://github.com/nurbo1-create/tabyl

## Быстрый запуск через Docker Compose

Требования:
- Docker Desktop / Docker Engine с Compose v2;
- свободные порты 5173 и 8000.

1. Создайте локальный `.env`:

```bash
cp .env.example .env
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

2. В `.env` замените `change-me-local-only` на локальный тестовый пароль.

3. Запустите:

```bash
docker compose up --build
```

После старта:
- UI: http://localhost:5173
- Backend health: http://localhost:8000/health
- Swagger: http://localhost:8000/docs

Vite проксирует `/api` и `/media` в `http://backend:8000`, поэтому браузер работает через один origin.

Остановка:

```bash
docker compose down
```

Удаление локальных volumes:

```bash
docker compose down -v
```

> `down -v` удаляет локальную PostgreSQL БД и тестовые фото.

## Текущее состояние БД

PostgreSQL и первая Alembic-миграция уже есть в `main`. DB-04 (реальное подключение backend repositories к PostgreSQL) ещё не завершён, поэтому backend может временно продолжать использовать in-memory storage. `TABYL_DATABASE_URL` уже предусмотрен для Alembic и будущей интеграции.

## Проверки без Docker

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
# Windows: .venv\Scripts\activate
pip install -e ".[dev]"
ruff check .
ruff format --check .
pytest
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm ci
npm test
npm run build
npm run dev
```

## CI

GitHub Actions запускается на Pull Request и push в `main`.

Backend:
- `pip install -e ".[dev]"`
- `ruff check .`
- `ruff format --check .`
- `pytest`

Frontend:
- `npm ci`
- `npm test`
- `npm run build`

Не считать CI зелёным до фактического успешного Actions run.

## Правила

- Не коммитить `.env`, токены, пароли, реальные персональные данные и Docker volumes.
- Работать через отдельные ветки и Pull Request.
- Не делать merge в `main` без review.
- Не писать `PASS`, если проверка реально не выполнялась.
