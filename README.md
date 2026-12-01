# Tabyl

Tabyl — веб-приложение для поиска потерянных и найденных вещей.

Repository: https://github.com/nurbo1-create/tabyl

Учебный MVP по дисциплине «Управление ИТ-проектами» (2026). Пользователь может зарегистрироваться,
опубликовать объявление «Жоғалды / Потеряно» или «Табылды / Найдено» с одним фото, найти объявления
по слову, типу, категории и городу, связаться с автором по контакту, который тот разрешил показать,
и отметить свою вещь как возвращённую. Интерфейс на казахском и русском.

- **Демо и итоговая приёмка:** [docs/demo.md](docs/demo.md) (сценарий 4.1, результаты, скриншоты, ограничения)
- **Контракт API:** [docs/api-contract.md](docs/api-contract.md)
- **Проект по неделям курса:** [docs/weeks.md](docs/weeks.md) (тема, лабораторная и что сделано в коде)
- **QA-матрица и чек-лист релиза:** [docs/qa-test-matrix.md](docs/qa-test-matrix.md)

## Команда и вклад

| Участник | Роль | Задачи и PR |
|---|---|---|
| Нурбол (`nurbo1-create`) | Frontend, продуктовая приёмка, владелец репозитория | FE-01…FE-08: #1–#5, #12, #13, #15 |
| Абыл (`hollanddz228`) | Backend, API, авторизация | BE-01…BE-08: #6–#11, #18, #20 (в `main` через #21) |
| Нурбек (`nurbektasemen-cmd`) | База данных, модели, миграции | DB-01…DB-03, DB-05, DB-06: #14, #16, #22, #23 |
| Амир (`JustAm1r`) | DevOps, CI, Docker | OPS-01, OPS-03: #17, #24 |

## Архитектура

```text
Браузер ──► Vite (React 19 + TypeScript, :5173)
              │  прокси /api и /media (один origin)
              ▼
           FastAPI (:8000) ── сессия в HttpOnly cookie, CSRF + Origin, лимит входа
              │                Argon2 для паролей, фото с удалением EXIF
              ├── хранилище: пока в памяти (DB-04 подключит SQLite)
              └── /media: загруженные фото
SQLite + SQLAlchemy 2 + Alembic: схема users / sessions / listings
GitHub Actions: Ruff, pytest, Vitest, сборка фронта на каждый PR
```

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
