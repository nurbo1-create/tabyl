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

2. Запустите:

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

> `down -v` удаляет файл базы SQLite и тестовые фото из volumes.

## Текущее состояние БД

База — SQLite (решение команды, PR #16); отдельный сервер БД не нужен. В Compose путь к файлу базы — `/app/data/tabyl.sqlite3`, каталог сохраняется в Docker volume. DB-04 (подключение API к SQLite) ещё не завершён, поэтому backend пока хранит данные в памяти. Для локальных миграций вне Docker используйте настройки из `backend/alembic/README.md`.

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
