# Tabyl: курс апталары бойынша

Tabyl жобасы «АТ-жобаларды басқару» курсымен (15 апта, 2026 жылдың күзі) қалай байланысты: аптаның
дәріс тақырыбы, зертханалық жұмыс (ЗЖ) және оның нәтижесі репозиторийдің қай жерінде көрінеді.
ЗЖ есептері оқытушыға жеке тапсырылды; мұнда оларды растайтын код, PR және құжаттарға сілтемелер берілген.

Белгілер: ✅ репозиторийде бар, 📄 тек ЗЖ есебінде, ⏳ алда.

| Апта | Дәріс тақырыбы | ЗЖ | Tabyl бойынша не істелді | Қайдан көруге болады |
|---|---|---|---|---|
| 1 | 2026 жылғы АТ-жоба | ЗЖ 1. Еңбек нарығы және сәтсіз жобаны талдау | ✅ Еңбек нарығы талдауы; Tabyl жоба карточкасы (мәселе, метрикалар, команда, тәуекел) | [docs/portfolio/](portfolio/lz01-labor-market-failed-project.md) |
| 2 | Жеткізу модельдері | ЗЖ 2. Жеткізу моделін таңдау, ADR, жұмыс кеңістігі | ✅ Tabyl үшін ADR-001: hybrid (WBS және SoW + апталық итерациялар, WIP, DoR/DoD). Міндеттер жеке тармақта, `main`-ге тек PR арқылы | [ADR-0001](adr/0001-delivery-model-hybrid.md), [AGENTS.md](../AGENTS.md), [CLAUDE.md](../CLAUDE.md) |
| 3 | Инициация | ЗЖ 3. Бизнес-кейс, жарғы, қаржылық модель | ✅ Tabyl бизнес-кейсі: 4 нұсқа, 3 жылдық TCO, өтелу шегі және сезімталдық; жарғы. Ақша мәндері болжам ретінде белгіленген | [docs/plan/lz03](plan/lz03-business-case-charter.md), [finmodel.ods](finmodel.ods); стек: [README](../README.md#архитектура) |
| 4 | Мүдделі тараптар және талаптар | ЗЖ 4. Story map, бэклог, ФЕТ | ✅ Tabyl мүдделі тараптары, JTBD, story map, US-01…US-18, ФЕТ. Сұхбат сұрақтары дайын, сұхбаттар әлі өткізілмеген | [docs/requirements/lz04](requirements/lz04-stakeholders-story-map-backlog.md), [ТЗ v1.0](requirements/tz-v1.md) |
| 5 | Жеткізуді жоспарлау | ЗЖ 5. WBS, тәуелділіктер, командалар топологиясы | ✅ Tabyl басталды. Міндеттер рөлдер бойынша бөлінді: FE-01…08, BE-01…08, DB-01…06, OPS-01…07 | [Команда және үлес](../README.md#команда-және-үлес) |
| 6 | Бағалау | ЗЖ 6. Throughput және Монте-Карло болжамы | 📄 Throughput және ықтималдық болжам | Нақты тарих: [біріктірілген PR тізімі](https://github.com/nurbo1-create/tabyl/pulls?q=is%3Apr+is%3Amerged) |
| 7 | Тәуекелдер және қауіпсіздік | ЗЖ 7. RAID, қауіптер моделі, сәйкестік чек-парағы | ✅ Қауіптер моделіндегі шаралар кодта іске асты: Argon2 құпиясөздері, HttpOnly cookie сессиясы, CSRF + Origin тексеруі, сәтсіз кіру лимиті, фотоны тексеру және EXIF жою | [core/auth.py](../backend/app/core/auth.py), [core/csrf.py](../backend/app/core/csrf.py), [core/rate_limit.py](../backend/app/core/rate_limit.py), [media/images.py](../backend/app/media/images.py); PR [#7](https://github.com/nurbo1-create/tabyl/pull/7), [#11](https://github.com/nurbo1-create/tabyl/pull/11), [#18](https://github.com/nurbo1-create/tabyl/pull/18) |
| 8 | Бюджет, шарттар, SLA, FinOps | ЗЖ 8. SoW, SLA/SLO, бюджет (АБ-1) | 📄 SoW: MVP шекаралары. Репозиторийде MVP-ге не кіреді, не кірмейді | [MVP-ден тыс](demo.md#5-mvp-ден-тыс-out-of-scope-және-себебі) |
| 9 | Практикадағы икемді жеткізу | ЗЖ 9. Workflow, WIP, DoR/DoD, Sprint 1 | ✅ Жұмыс шағын PR-лармен жүрді (бір PR — бір міндет), әрқайсысы `main`-ге біріктірер алдында тексерілді | [Барлық PR](https://github.com/nurbo1-create/tabyl/pulls?q=is%3Apr) |
| 10 | Инженерлік тиімділік: DORA, CI/CD | ЗЖ 10. Branch protection, code review, релиз жоспары, rollback | ✅ Әр PR мен `main`-ге push кезінде GitHub Actions: Ruff, pytest, Vitest, фронтенд жинағы. `main`-ге тікелей push жабық, тек PR арқылы. Docker Compose | [ci.yml](../.github/workflows/ci.yml), [Actions](https://github.com/nurbo1-create/tabyl/actions), PR [#17](https://github.com/nurbo1-create/tabyl/pull/17), [#24](https://github.com/nurbo1-create/tabyl/pull/24) |
| 11 | Сапа, қабылдау және пайдалану | ЗЖ 11. Тестілеу стратегиясы, UAT, инцидент | ✅ Автотесттер (01.12.2026: backend 159, frontend 91), 4.1 сценарийі бойынша қабылдау (10/10 PASS), QA-матрица және релиз чек-парағы | [docs/demo.md](demo.md), [docs/qa-test-matrix.md](qa-test-matrix.md) |
| 12 | ЖИ компоненті бар жобалар | ЗЖ 12. ЖИ-функцияны бағалау, evals, финалдық ADR | 📄 Шешім (ADR): «жоғалды ↔ табылды» ЖИ-сәйкестендіруі MVP-ге кірмейді | [MVP-ден тыс](demo.md#5-mvp-ден-тыс-out-of-scope-және-себебі) |
| 13 | ЖИ менеджердің құралы ретінде | ЗЖ 13. Жобаның өз ЖИ-көмекшісі (PM Assistant) | ✅ Код ЖИ-көмекшілермен (Codex, Claude Code) репозиторийдің ортақ ережелері бойынша жазылды; әр өзгеріс PR және тесттер арқылы өтті | [AGENTS.md](../AGENTS.md), [CLAUDE.md](../CLAUDE.md) |
| 14 | Портфель, құндылық, статус | ЗЖ 14. Басымдық беру және статус-есеп (АБ-2) | ⏳ ЗЖ 14 әлі орындалмаған. 03.12.2026 статусы: MVP жұмыс істейді, CI-да e2e және қауіпсіздік тексерулері жасыл (#29, #45). Кешке жабылды: FR-16 өңдеу және жою (#40, PR #50), Docker Compose-та бэкап және қалпына келтіру (#42, PR #64), k6: p95 50,96 мс, қате 0% (#44, PR #65), міндетті CI тексерістерінің дәлелі (PR #63). Ашық: runbook-ты бөгде адамның тексеруі (#47, PR #51), #53 (09.12 дейін) | [Тақта](https://github.com/users/nurbo1-create/projects/2), [Шектеулер](demo.md#4-белгілі-шектеулер-01122026) |
| 15 | Адамдар, аяқтау, кәсіпке кіру | ЗЖ 15. Жобаны қорғау | ⏳ Қорғауда көрсету сценарийі және скриншоттар дайын | [Қалай көрсету](demo.md#2-қорғауда-қалай-көрсету-шамамен-4-минут) |

## Жоба барысында қабылданған шешімдер

| Күні | Шешім | Себебі | PR |
|---|---|---|---|
| 01.12.2026 | PostgreSQL орнына SQLite | Деплойсыз оқу MVP-і, бір дана, барлық қатысушыда іске қосу оңай; қажет болса Alembic миграциясы арқылы қайтуға болады | [#16](https://github.com/nurbo1-create/tabyl/pull/16) |
| 01.12.2026 | CSRF: `tabyl_csrf` cookie + `X-CSRF-Token` тақырыбы + Origin тексеру | HttpOnly cookie-дегі сессия сұраныстарды жасандылаудан қорғауды қажет етеді | [#18](https://github.com/nurbo1-create/tabyl/pull/18) |
| 01.12.2026 | API деректерді SQLite-та сақтайды | Сервер қайта іске қосылғанда деректер жоғалмауы керек | [#27](https://github.com/nurbo1-create/tabyl/pull/27) |
| 01.12.2026 | Жария деплой жоқ | Тек синтетикалық деректермен жергілікті демо | — |
| 02.12.2026 | Түс, күн, орын бойынша сүзгілер және Smart Matching (ЗЖ 5, WBS 1.4.2, 1.5) | Оқытушы MVP-ді қабылдамады: WBS пен SoW уәде еткен функциялар кодта болмады | осы тармақтың PR-ы |
| 02.12.2026 | 70 синтетикалық хабарландыру генераторы (зерно 42) | Каталог алғашқы іске қосуда бос болды | осы тармақтың PR-ы |
| 02.12.2026 | Хабарлама, модерация, өңдеу/жою MVP-ден алынды | Мерзім; [CR-001](change-requests/CR-001-mvp-scope.md) | — |
| 02.12.2026 | ЗЖ 5–13 есептері репозиторийге көшірілді | Методичка 1.1: артефакт репозиторийде сілтемемен ашылуы керек | [README](../README.md#зертханалық-жұмыстар-бойынша-артефактілер) |

## Код қайда

| Бөлік | Бума |
|---|---|
| Интерфейс (React + TypeScript) | [frontend/src](../frontend/src) |
| API (FastAPI) | [backend/app](../backend/app) |
| Дерекқор: модельдер, миграциялар, SQLite қоймасы | [backend/app/models](../backend/app/models), [backend/alembic](../backend/alembic), [backend/app/db](../backend/app/db) |
| Smart Matching | [backend/app/services/matching.py](../backend/app/services/matching.py) |
| Демо-деректер генераторы | [backend/app/db/demo_data.py](../backend/app/db/demo_data.py) |
| ЗЖ артефактілері | [docs/plan](plan), [docs/estimation](estimation), [notebooks](../notebooks), [docs/security](security), [docs/contract](contract), [docs/process](process), [docs/ops](ops), [docs/qa](qa), [docs/adr](adr), [docs/pm-assistant](pm-assistant) |
| Тесттер | [backend/tests](../backend/tests), [frontend/tests](../frontend/tests) |
| CI | [.github/workflows/ci.yml](../.github/workflows/ci.yml) |
| Docker | [docker-compose.yml](../docker-compose.yml), [backend/Dockerfile](../backend/Dockerfile) |
