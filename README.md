# Tabyl

Tabyl — жоғалған және табылған заттарды іздеуге арналған веб-қосымша.

Repository: https://github.com/nurbo1-create/tabyl

«АТ-жобаларды басқару» пәні бойынша оқу MVP-і (2026). Пайдаланушы тіркеліп, бір фотосы бар
«Жоғалды / Потеряно» немесе «Табылды / Найдено» хабарландыруын жариялай алады, хабарландыруларды сөз,
түр, санат және қала бойынша таба алады, автормен ол көрсетуге рұқсат берген байланыс арқылы хабарласа
алады және өз затын иесіне қайтарылды деп белгілей алады. Интерфейс қазақ және орыс тілдерінде.

- **Демо және түпкілікті қабылдау:** [docs/demo.md](docs/demo.md) (4.1 сценарийі, нәтижелер, скриншоттар, шектеулер)
- **API келісімшарты:** [docs/api-contract.md](docs/api-contract.md)
- **Жоба курс апталары бойынша:** [docs/weeks.md](docs/weeks.md) (тақырып, зертханалық жұмыс және кодта не істелді)
- **QA-матрица және релиз чек-парағы:** [docs/qa-test-matrix.md](docs/qa-test-matrix.md)

## Команда және үлес

| Қатысушы | Рөлі | Міндеттер және PR |
|---|---|---|
| Нурбол (`nurbo1-create`) | Frontend, өнімдік қабылдау, репозиторий иесі | FE-01…FE-08: #1–#5, #12, #13, #15 |
| Абыл (`hollanddz228`) | Backend, API, авторизация | BE-01…BE-08: #6–#11, #18, #20 (`main`-ге #21 арқылы) |
| Нурбек (`nurbektasemen-cmd`) | Дерекқор, модельдер, миграциялар | DB-01…DB-03, DB-05, DB-06: #14, #16, #22, #23, #27 |
| Амир (`JustAm1r`) | DevOps, CI, Docker | OPS-01, OPS-03: #17, #24, #26 |

## Архитектура

```text
Браузер ──► Vite (React 19 + TypeScript, :5173)
              │  /api және /media проксиі (бір origin)
              ▼
           FastAPI (:8000) ── HttpOnly cookie-дегі сессия, CSRF + Origin, кіру лимиті
              │                құпиясөздерге Argon2, EXIF жойылатын фото
              ├── қойма: SQLite
              └── /media: жүктелген фотолар
SQLite + SQLAlchemy 2 + Alembic: users / sessions / listings схемасы
GitHub Actions: әр PR-да Ruff, pytest, Vitest, фронтенд жинағы
```

## Docker Compose арқылы жылдам іске қосу

Талаптар:
- Compose v2 бар Docker Desktop / Docker Engine;
- бос 5173 және 8000 порттары.

1. Жергілікті `.env` жасаңыз:

```bash
cp .env.example .env
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

2. Іске қосыңыз:

```bash
docker compose up --build
```

Іске қосылғаннан кейін:
- UI: http://localhost:5173
- Backend health: http://localhost:8000/health
- Swagger: http://localhost:8000/docs

Vite `/api` және `/media` сұраныстарын `http://backend:8000`-ге проксилейді, сондықтан браузер бір origin арқылы жұмыс істейді.

Тоқтату:

```bash
docker compose down
```

Жергілікті volumes жою:

```bash
docker compose down -v
```

> `down -v` SQLite база файлын және тест фотоларын volumes-тен жояды.

## Дерекқордың қазіргі күйі

Backend пайдаланушыларды, сессияларды және хабарландыруларды SQLite-та сақтайды. Контейнер іске қосылғанда Alembic миграцияларын қолданады. Compose `/app/data/tabyl.sqlite3` файлын `backend_data` томында сақтайды. Docker-сыз іске қосқанда алдымен `backend` бумасынан миграцияны орындаңыз.

## Docker-сыз тексеру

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
alembic upgrade head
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

GitHub Actions Pull Request кезінде және `main`-ге push кезінде іске қосылады.

Backend:
- `pip install -e ".[dev]"`
- `ruff check .`
- `ruff format --check .`
- `pytest`

Frontend:
- `npm ci`
- `npm test`
- `npm run build`

Actions run нақты сәтті өтпейінше CI-ды жасыл деп санамаңыз.

## Ережелер

- `.env`, токендерді, құпиясөздерді, нақты дербес деректерді және Docker volumes-ті коммитке қоспау.
- Жеке тармақтар және Pull Request арқылы жұмыс істеу.
- `main`-ге review-сыз merge жасамау.
- Тексеру нақты орындалмаса, `PASS` деп жазбау.
