# Tabyl

Tabyl — жоғалған және табылған заттарды іздеуге арналған веб-қосымша.

Repository: https://github.com/nurbo1-create/tabyl

«АТ-жобаларды басқару» пәні бойынша оқу MVP-і (2026). Пайдаланушы тіркеліп, бір фотосы бар
«Жоғалды / Потеряно» немесе «Табылды / Найдено» хабарландыруын жариялай алады, хабарландыруларды сөз,
орын, түр, санат, түс, қала және оқиға күндері бойынша таба алады, **Smart Matching** ұсынған ұқсас
хабарландыруларды көре алады, өз хабарландыруын өңдеп немесе жоя алады, автормен ол көрсетуге рұқсат берген байланыс арқылы хабарласа алады және
өз затын иесіне қайтарылды деп белгілей алады. Интерфейс қазақ және орыс тілдерінде.

Алғашқы іске қосуда каталог **70 синтетикалық хабарландырумен** толтырылады (8 демо-аккаунт,
`demo1@example.com` … `demo8@example.com`, құпиясөз `Demo12345!`). Барлық деректер ойдан шығарылған.

- **Демо және түпкілікті қабылдау:** [docs/demo.md](docs/demo.md) (4.1 сценарийі, нәтижелер, скриншоттар, шектеулер)
- **Жоба тақтасы:** [GitHub Projects](https://github.com/users/nurbo1-create/projects/2) (бағандар, WIP лимиті, Owner/Size/Iteration/Risk ID; ережелері: [вики, «Команда процесі»](https://github.com/nurbo1-create/tabyl/wiki/Команда-процесі))
- **API келісімшарты:** [docs/api-contract.md](docs/api-contract.md)
- **Жоба курс апталары бойынша:** [docs/weeks.md](docs/weeks.md) (тақырып, зертханалық жұмыс және кодта не істелді)
- **QA-матрица және релиз чек-парағы:** [docs/qa-test-matrix.md](docs/qa-test-matrix.md)
- **MVP көлемінің өзгерісі:** [docs/change-requests/CR-001-mvp-scope.md](docs/change-requests/CR-001-mvp-scope.md)

## Зертханалық жұмыстар бойынша артефактілер

Әр ЗЖ нәтижесі методичкадағы бумада жатыр. 1–4 ЗЖ алдымен басқа оқу жобасы бойынша орындалған еді; 03.12.2026 олар Tabyl бойынша қайта жазылды
(бастапқы нұсқасы git тарихында, PR #57). Толығырақ: [docs/weeks.md](docs/weeks.md).
Әр ЗЖ-ның тапсыру жолы: [вики, «Тапсыру журналы»](https://github.com/nurbo1-create/tabyl/wiki/Тапсыру-журналы) (көшірмесі [docs/wiki/](docs/wiki/Home.md)).

| ЗЖ | Тақырып | Артефакт | Кодтағы дәлел |
|---|---|---|---|
| 1 | Еңбек нарығы, сәтсіз жоба талдауы, жоба карточкасы | [docs/portfolio/](docs/portfolio/lz01-labor-market-failed-project.md) | Tabyl жоба карточкасы: мәселе, М-1…М-3 метрикалары, команда, басты тәуекел |
| 2 | Жеткізу моделі, ADR-001, жұмыс кеңістігі | [docs/adr/0001-delivery-model-hybrid.md](docs/adr/0001-delivery-model-hybrid.md) | Tabyl үшін hybrid: WBS + апталық итерациялар, PR арқылы жұмыс, [тақта](https://github.com/users/nurbo1-create/projects/2) |
| 3 | Бизнес-кейс, қаржылық модель, жарғы | [docs/plan/](docs/plan/lz03-business-case-charter.md), [docs/finmodel.ods](docs/finmodel.ods) | Tabyl бизнес-кейсі: 4 нұсқа, TCO, өтелу шегі (болжам мәндер белгіленген), жарғы |
| 4 | Мүдделі тараптар, story map, бэклог, ФЕТ | [docs/requirements/](docs/requirements/lz04-stakeholders-story-map-backlog.md), [story map](docs/requirements/story-map.png), [трекердегі тарихтар](https://github.com/nurbo1-create/tabyl/issues?q=label%3Auser-story) | US-01…US-18 → ФЕТ, [ТЗ v1.0](docs/requirements/tz-v1.md); сұхбаттар әлі өткізілмеген |
| 5 | WBS, релиздер, тәуелділіктер, RACI, capacity | [docs/plan/](docs/plan/lz05-wbs-releases-raci-capacity.md), [dependencies.md](docs/plan/dependencies.md) | WBS 1.4.2 → сүзгілер, 1.5 → Smart Matching |
| 6 | Throughput, Monte Carlo | [notebooks/lz06_monte_carlo.ipynb](notebooks/lz06_monte_carlo.ipynb), [data/throughput.csv](data/throughput.csv), [docs/estimation/](docs/estimation/lz06-throughput-backlog.md) | ноутбук зерно 42-мен қайта іске қосылады |
| 7 | RAID, тәуекелдер | [docs/security/](docs/security/lz07-raid-delivery-risks.md) (EMV резерві), [шаралар трекерде](https://github.com/nurbo1-create/tabyl/issues?q=label%3Arisk) | Argon2, CSRF, кіру лимиті, EXIF жою (`backend/app/core`, `media`) |
| 8 | SoW, UAT-01…08 | [docs/contract/](docs/contract/lz08-sow.md), [SLO/SLA](docs/contract/slo-sla.md), [бюджет 12 ай](docs/contract/budget-12m.ods), [хостинг](docs/contract/hosting-comparison.md) | D-01, D-02 орындалды; D-03, D-04 — [CR-001](docs/change-requests/CR-001-mvp-scope.md); k6 p95 50,96 мс |
| 9 | Workflow, WIP, DoR/DoD | [docs/process/](docs/process/lz09-workflow-wip-dod.md), [ағын метрикалары](docs/process/flow-metrics.md), [data/flow_prs.csv](data/flow_prs.csv) | бір PR — бір міндет, [PR тізімі](https://github.com/nurbo1-create/tabyl/pulls?q=is%3Apr), [тақта](https://github.com/users/nurbo1-create/projects/2) WIP лимиттерімен |
| 10 | Branch protection, релиз, rollback | [docs/ops/](docs/ops/lz10-branch-protection-release-rollback.md), [DORA есебі](docs/ops/dora-report.md), [scripts/dora.py](scripts/dora.py) | `main` ережесі, [ci.yml](.github/workflows/ci.yml) |
| 11 | Тестілеу стратегиясы, сапа қақпалары | [docs/qa/](docs/qa/lz11-test-strategy-quality-gates.md), [docs/qa-test-matrix.md](docs/qa-test-matrix.md) | backend және frontend автотесттері, демо-деректер генераторы |
| 12 | ЖИ функциясы, ADR | [ADR-0002](docs/adr/0002-ai-category-suggestion.md), [evals/](evals/README.md) (карта, жиын, базалық шешім); тағы [ADR-0003](docs/adr/0003-sqlite-instead-of-postgresql.md) (SQLite) | шешім: MVP-ге қосылмады; [evals/run_baseline.py](evals/run_baseline.py) |
| 13 | PM-ассистент, үнем есебі | [docs/pm-assistant/](docs/pm-assistant/lz13-process-card-savings.md), [есеп](docs/pm-assistant/reports/status_2026-W49.md), [тексеру журналы](docs/pm-assistant/verification-log.md), [нұсқаулық](docs/pm-assistant/team-guide.md) | [scripts/weekly_status.py](scripts/weekly_status.py), [weekly-status.yml](.github/workflows/weekly-status.yml) |
| 14 | WSJF, дашборд, статус-есеп, өзгерістерді басқару | [docs/portfolio/lz14](docs/portfolio/lz14-wsjf-status-change.md), [wsjf.ods](docs/portfolio/wsjf.ods), [дашборд](docs/portfolio/dashboard.md) | [scripts/dashboard.py](scripts/dashboard.py) |
| 15 | Қорғау, портфолио, сабақтар | [портфолио индексі](docs/portfolio/README.md), [прогноз/факт және сабақтар](docs/portfolio/lz15-forecast-fact-lessons.md) | [демо](docs/demo.md) |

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

> `down -v` SQLite база файлын және тест фотоларын volumes-тен жояды. Келесі `up` кезінде демо-каталог қайта жасалады.
> Бос базамен іске қосу үшін: `TABYL_DEMO_DATA=0 docker compose up --build`.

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
python -m app.db.demo_data --if-empty   # 70 синтетикалық хабарландыру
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
