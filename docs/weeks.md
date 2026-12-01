# Tabyl по неделям курса

Как проект Tabyl связан с курсом «Управление ИТ-проектами» (15 недель, осень 2026): тема недели,
лабораторная работа (ЛЗ) и что из этого реально есть в репозитории. Отчёты по ЛЗ сдавались отдельно
(документы участников), здесь — ссылки на код, PR и документы, которые их подтверждают.

Обозначения: ✅ есть в репозитории, 📄 только в отчёте по ЛЗ, ⏳ впереди.

| Неделя | Тема лекции | ЛЗ | Что сделано по Tabyl | Где смотреть |
|---|---|---|---|---|
| 1 | ИТ-проект в 2026 году | ЛЗ 1. Рынок труда и разбор провального проекта | 📄 Учебный анализ, к коду не относится | — |
| 2 | Модели поставки | ЛЗ 2. Модель поставки, ADR, рабочее пространство | 📄 Недели 1–4 Нурбол вёл другой учебный проект («Өтінім»). В Tabyl из этого взят порядок работы: задачи в ветках, слияние только через PR | [AGENTS.md](../AGENTS.md), [CLAUDE.md](../CLAUDE.md) |
| 3 | Инициация, бизнес-кейс, устав | ЛЗ 3. Бизнес-кейс, устав, финмодель | 📄 Финмодель на открытом стеке (бесплатные инструменты) | Стек в [README](../README.md#архитектура) |
| 4 | Стейкхолдеры и требования | ЛЗ 4. Story map, бэклог, НФТ | 📄 Требования; в Tabyl они стали пользовательскими сценариями MVP | [docs/demo.md](demo.md#1-результат-приёмки-факт) (сценарий 4.1) |
| 5 | Планирование: WBS, зависимости, команды | ЛЗ 5. WBS, план релизов, зависимости | ✅ Старт Tabyl. Задачи разбиты по ролям: FE-01…08, BE-01…08, DB-01…06, OPS-01…07 | [Команда и вклад](../README.md#команда-и-вклад) |
| 6 | Оценка | ЛЗ 6. Прогноз сроков (Монте-Карло) | 📄 Throughput и вероятностный прогноз | Фактическая история: [список PR](https://github.com/nurbo1-create/tabyl/pulls?q=is%3Apr+is%3Amerged) |
| 7 | Риски, безопасность, соответствие | ЛЗ 7. RAID, модель угроз, чек-лист | ✅ Меры из модели угроз реализованы в коде: пароли Argon2, сессия в HttpOnly cookie, CSRF + проверка Origin, лимит неудачных входов, проверка фото и удаление EXIF | [core/auth.py](../backend/app/core/auth.py), [core/csrf.py](../backend/app/core/csrf.py), [core/rate_limit.py](../backend/app/core/rate_limit.py), [media/images.py](../backend/app/media/images.py); PR [#7](https://github.com/nurbo1-create/tabyl/pull/7), [#11](https://github.com/nurbo1-create/tabyl/pull/11), [#18](https://github.com/nurbo1-create/tabyl/pull/18) |
| 8 | Бюджет, контракты, SLA | ЛЗ 8. SoW, SLA/SLO, бюджет (РК-1) | 📄 SoW: границы MVP. В репозитории — что входит в MVP и что нет | [Out of scope](demo.md#5-вне-mvp-out-of-scope-и-почему) |
| 9 | Гибкая поставка: поток | ЛЗ 9. Два спринта, WIP, DoR/DoD | ✅ Работа шла маленькими PR по одной задаче, каждый проверялся перед слиянием в `main` | [Все PR](https://github.com/nurbo1-create/tabyl/pulls?q=is%3Apr) |
| 10 | DORA, CI/CD, релизы | ЛЗ 10. CI/CD-пайплайн и DORA | ✅ GitHub Actions на каждый PR и push в `main`: Ruff, pytest, Vitest, сборка фронта. Прямой push в `main` запрещён, только через PR. Docker Compose | [ci.yml](../.github/workflows/ci.yml), [Actions](https://github.com/nurbo1-create/tabyl/actions), PR [#17](https://github.com/nurbo1-create/tabyl/pull/17), [#24](https://github.com/nurbo1-create/tabyl/pull/24) |
| 11 | Качество, приёмка, эксплуатация | ЛЗ 11. План тестов, UAT, инцидент | ✅ Автотесты (backend 159, frontend 91 на 01.12.2026), приёмка по сценарию 4.1 (10/10 PASS), QA-матрица и чек-лист релиза | [docs/demo.md](demo.md), [docs/qa-test-matrix.md](qa-test-matrix.md) |
| 12 | Проекты с компонентом ИИ | ЛЗ 12. План ИИ-функции, evals | 📄 Решение (ADR): ИИ-подбор «потеряно ↔ найдено» в MVP не включаем | [Out of scope](demo.md#5-вне-mvp-out-of-scope-и-почему) |
| 13 | ИИ как инструмент менеджера | ЛЗ 13. Свой ИИ-ассистент PM | ✅ Код писали с ИИ-ассистентами (Codex, Claude Code) по общим правилам репозитория; каждое изменение проходило через PR и тесты | [AGENTS.md](../AGENTS.md), [CLAUDE.md](../CLAUDE.md) |
| 14 | Портфель, ценность, статус | ЛЗ 14. Приоритизация и статус-отчёт (РК-2) | ⏳ Статус на 01.12.2026: MVP работает, данные сохраняются в SQLite (#27). В работе: e2e-тест и проверки безопасности в CI | [Ограничения](demo.md#4-известные-ограничения-на-01122026) |
| 15 | Люди, завершение, вход в профессию | ЛЗ 15. Защита проекта | ⏳ Сценарий показа на защите и скриншоты готовы | [Как показать](demo.md#2-как-показать-на-защите-около-4-минут) |

## Решения, принятые по ходу проекта

| Дата | Решение | Почему | PR |
|---|---|---|---|
| 01.12.2026 | SQLite вместо PostgreSQL | Учебный MVP без деплоя, один экземпляр, проще запуск у всех участников | [#16](https://github.com/nurbo1-create/tabyl/pull/16) |
| 01.12.2026 | CSRF: cookie `tabyl_csrf` + заголовок `X-CSRF-Token` + проверка Origin | Сессия в HttpOnly cookie требует защиты от подделки запросов | [#18](https://github.com/nurbo1-create/tabyl/pull/18) |
| 01.12.2026 | Без публичного деплоя | Только локальное демо с синтетическими данными | — |

## Где код

| Часть | Папка |
|---|---|
| Интерфейс (React + TypeScript) | [frontend/src](../frontend/src) |
| API (FastAPI) | [backend/app](../backend/app) |
| База: модели, миграции, хранилище SQLite | [backend/app/models](../backend/app/models), [backend/alembic](../backend/alembic), [backend/app/db](../backend/app/db) |
| Тесты | [backend/tests](../backend/tests), [frontend/tests](../frontend/tests) |
| CI | [.github/workflows/ci.yml](../.github/workflows/ci.yml) |
| Docker | [docker-compose.yml](../docker-compose.yml), [backend/Dockerfile](../backend/Dockerfile) |
