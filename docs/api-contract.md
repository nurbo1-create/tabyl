# Tabyl — API-контракт v0.1

**Статус:** реализовано в `backend/` (BE-01…BE-07, BE-03 — PR #18). Источник правды — этот файл и живой OpenAPI (`/docs`, `/openapi.json`). Тест `backend/tests/test_api_contract_doc.py` падает, если в OpenAPI появился эндпоинт, которого здесь нет.
**Редактор:** Абыл (master plan 9.3). Любое изменение пути, поля, типа или auth-механизма — отдельный PR и уведомление всей команды (5.4); breaking changes подтверждают все четверо.
**Основа:** master plan, разделы 2.3, 5, 6.3, 11.2.

Все примеры ниже — реальные ответы сервера на синтетических данных (`user@example.com`, `@example_test_contact`); UUID, токены и время в вашей среде будут другими.

---

## 1. Общие правила

| Правило | Значение |
|---|---|
| Префикс API | `/api/v1`. Вне префикса только `GET /health` и `GET /media/{name}` |
| Origin | браузер работает с одним origin: Vite dev-сервер проксирует `/api` и `/media` на backend (`localhost:8000`) |
| Формат | JSON, UTF-8. Загрузка фото — `multipart/form-data` |
| Идентификаторы | UUID (строка) |
| Время | ISO 8601 UTC, суффикс `Z`: `"2026-12-01T10:00:00Z"`; даты — `"2026-11-30"` |
| Значения enum | английские, в верхнем регистре (раздел 3) |
| Лишние поля в теле | запрещены → `422` |
| Тексты | обрезаются по краям (`trim`) до проверки длины |

### 1.1. Аутентификация — сессия в cookie

- `POST /auth/login` ставит cookie **`tabyl_session`**: `HttpOnly; SameSite=Lax; Path=/; Max-Age=604800` (7 дней), `Secure` везде, кроме `TABYL_ENV=development`.
- В cookie — случайный непрозрачный токен; в хранилище — только его SHA-256. Токен **никогда** не приходит в JSON.
- JavaScript cookie сессии не видит и не хранит; фронт отправляет запросы с `credentials: 'same-origin'`.
- Выход отзывает сессию **на сервере**: старая cookie больше не работает.
- Пароль хранится только как Argon2-хеш.

### 1.2. CSRF и Origin (BE-03)

Для **всех** `POST`, `PUT`, `PATCH`, `DELETE`:

1. **Double submit.** Сервер ставит читаемую cookie **`tabyl_csrf`** (`Path=/; SameSite=Lax`, без `HttpOnly`, `Secure` вне development). Её значение нужно отправить в заголовке **`X-CSRF-Token`**.
2. **Origin.** Если браузер прислал `Origin`, он должен совпадать с origin самого API или быть в `TABYL_ALLOWED_ORIGINS`. В `development` дополнительно разрешены `http://localhost:5173` и `http://127.0.0.1:5173`. `Origin: null` отклоняется.

Как фронт получает токен:
- cookie выдаётся на **любой ответ**, если её ещё нет — в том числе гостю на первый `GET /api/v1/auth/me` (даже на `401`). Поэтому вход и регистрация работают с первого раза;
- `GET /api/v1/auth/csrf` возвращает токен явно;
- **после `login` и `logout` выдаётся новый токен** — фронт каждый раз читает текущее значение cookie.

`GET`-запросы токен не требуют.

| Ошибка | Ответ |
|---|---|
| нет заголовка / неверный токен / нет cookie | `403 {"detail": "CSRF token missing or invalid"}` |
| чужой или `null` Origin | `403 {"detail": "Origin not allowed"}` |

### 1.3. Формат ошибок

Тело ошибки **всегда** `{"detail": ...}`:

- **строка** — для HTTP-ошибок (`401`, `403`, `404`, `409`, `413`, `415`, `429`):
  ```json
  {"detail": "Listing not found"}
  ```
- **список** `{loc, msg, type}` — для ошибок валидации `422`. Введённые значения (`input`) **не возвращаются**, чтобы пароль не попал обратно в ответ:
  ```json
  {
    "detail": [
      {"loc": ["body", "display_name"], "msg": "String should have at least 2 characters", "type": "string_too_short"},
      {"loc": ["body", "password"], "msg": "String should have at least 8 characters", "type": "string_too_short"}
    ]
  }
  ```
- неожиданная ошибка → `500 {"detail": "Internal server error"}` без stack trace и внутренних путей.

Фронт обрабатывает обе формы (`extractDetail` в `frontend/src/api/errors.ts`).

### 1.4. Коды ответов

| Код | Когда |
|---|---|
| `200` | успешное чтение / изменение |
| `201` | создано (`register`, `POST /listings`) |
| `204` | `logout`, без тела |
| `401` | нужен вход: `{"detail": "Not authenticated"}`; неверный логин: `{"detail": "Invalid email or password"}` |
| `403` | CSRF/Origin (1.2) или не автор: `{"detail": "Only the author can change this listing"}` |
| `404` | нет такого объявления, кривой id или закрытое объявление для не-автора: `{"detail": "Listing not found"}` |
| `409` | email уже занят: `{"detail": "Email is already registered"}` |
| `413` | фото больше 5 MiB |
| `415` | файл не является настоящим JPEG / PNG / WebP |
| `422` | ошибка валидации (1.3) |
| `429` | слишком много неудачных входов, есть заголовок `Retry-After` |

---

## 2. Модели

### 2.1. User

| Поле | Тип | Где |
|---|---|---|
| `id` | UUID | везде |
| `display_name` | string, 2–50 | везде |
| `created_at` | datetime | везде |
| `email` | string | **только** `GET /auth/me` (свой email) |

Публичный User никогда не содержит `email`, `password_hash`, токенов.

### 2.2. ListingSummary — элемент каталога и «Мои объявления»

| Поле | Тип |
|---|---|
| `id` | UUID |
| `type` | `LOST` \| `FOUND` |
| `title` | string |
| `category` | Category |
| `color` | Color \| null |
| `city` | string |
| `event_date` | date \| null |
| `status` | `ACTIVE` \| `RETURNED` |
| `photo_url` | string \| null — `/media/<uuid>.<jpg\|png\|webp>` |
| `created_at` | datetime |

**Контакта и владельца в списке нет** (5.2).

### 2.3. ListingDetails = ListingSummary +

| Поле | Тип |
|---|---|
| `description` | string |
| `approximate_location` | string \| null |
| `contact_method` | `PHONE` \| `EMAIL` \| `TELEGRAM` \| null |
| `contact_value` | string \| null |
| `updated_at` | datetime |

`contact_method`/`contact_value` не `null` **только** если автор дал согласие при публикации **и** запрос сделал вошедший пользователь (риск R-D01, ЛЗ 7; #41). Гостю контакт не отправляется даже в JSON — фронт показывает «Байланысу үшін кіріңіз» со ссылкой на вход. `owner_id` и регистрационный email автора не возвращаются никогда.

### 2.4. Page\<T\>

```json
{"items": [ ... ], "total": 1, "page": 1, "page_size": 20}
```
`total` — число всех совпадений до пагинации. Страница за пределами — пустой `items` с верным `total`.

### 2.5. Enum и валидация (5.3)

| Поле | Значения / правило |
|---|---|
| `type` | `LOST`, `FOUND` |
| `status` | `ACTIVE`, `RETURNED` |
| `category` | `DOCUMENTS`, `ELECTRONICS`, `KEYS`, `CLOTHING`, `PETS`, `ACCESSORIES`, `OTHER` |
| `color` | `BLACK`, `WHITE`, `GRAY`, `RED`, `BLUE`, `GREEN`, `YELLOW`, `BROWN`, `OTHER`; необязательно |
| `sort` | `newest` (по умолчанию, по `created_at`), `event_date` (по дате события, без даты — в конце) |
| `contact_method` | `PHONE`, `EMAIL`, `TELEGRAM` |
| `title` | 3–120 |
| `description` | 10–2000 |
| `city` | 2–100 |
| `approximate_location` | 0–200, необязательно; пустая строка → `null` |
| `event_date` | `YYYY-MM-DD`, необязательно, **не позже сегодняшней даты в Казахстане (UTC+5)** |
| `contact_value` | 3–100; формат по методу: Telegram `^@?[A-Za-z0-9_]{5,32}$`, email `x@y.z`, телефон `^\+?[\d\s()-]{6,20}$` (те же правила, что `contactHref.ts` во фронте) |
| `display_name` | 2–50 |
| `email` | `x@y.z`, до 254; хранится и сравнивается в нижнем регистре без пробелов по краям |
| `password` | 8–128 при регистрации |
| `page` | ≥ 1, по умолчанию 1 |
| `page_size` | 1–50, по умолчанию 20 |
| `q` | до 100 |
| `image` | JPEG / PNG / WebP по **реальным байтам**, ≤ 5 MiB |

---

## 3. Эндпоинты

Обозначения: 🔓 — доступно гостю, 🔐 — нужна сессия, 🛡 — нужен `X-CSRF-Token` (1.2).

### 3.1. Служебные

#### `GET /health` 🔓
```json
{"status": "ok", "version": "0.1.0"}
```
Без секретов и конфигурации (11.2).

#### `GET /media/{name}` 🔓
Отдаёт фото объявления. `name` — только имена, сгенерированные сервером (`<32 hex>.jpg|png|webp`); всё остальное → `404`. Заголовки: `Content-Type` по формату, `X-Content-Type-Options: nosniff`, `Cache-Control: public, max-age=86400, immutable`.

### 3.2. Авторизация — `/api/v1/auth`

#### `GET /auth/csrf` 🔓
Возвращает токен и ставит cookie `tabyl_csrf`, если её нет.
```json
{"csrf_token": "D7ispzZxXmBdcatBjDteIWDTmbn_QEyABbxUvci45E8"}
```

#### `POST /auth/register` 🔓 🛡 → `201`
Создаёт аккаунт, **вход не выполняет** (фронт после регистрации вызывает `login`).
```json
{"display_name": "Test User", "email": "user@example.com", "password": "test-password-1"}
```
Ответ — User:
```json
{"id": "27b79e42-0b14-4766-a9f2-1d34edd3c251", "display_name": "Test User", "created_at": "2026-12-01T10:00:00Z"}
```
Ошибки: `409 Email is already registered` (в том числе `USER@example.com`), `422`.

#### `POST /auth/login` 🔓 🛡 → `200`
```json
{"email": "user@example.com", "password": "test-password-1"}
```
Ответ — User (без email) и cookies:
```
Set-Cookie: tabyl_session=<token>; expires=...; HttpOnly; Max-Age=604800; Path=/; SameSite=lax; Secure
Set-Cookie: tabyl_csrf=<new token>; Path=/; SameSite=lax; Secure
```
Ошибки:
- `401 Invalid email or password` — одинаково для неверного пароля и несуществующего email;
- `429 Too many login attempts, try again later` + `Retry-After: <секунды>` — после **5** неудачных попыток на email или **20** с одного адреса за **15 минут**. Пока блокировка действует, даже верный пароль получает `429`. Успешный вход сбрасывает счётчик email.

#### `POST /auth/logout` 🛡 → `204`
Отзывает сессию на сервере, удаляет cookie сессии, выдаёт новый `tabyl_csrf`. Без сессии тоже `204` (идемпотентно).

#### `GET /auth/me` 🔐 → `200`
```json
{"id": "27b79e42-...", "display_name": "Test User", "created_at": "2026-12-01T10:00:00Z", "email": "user@example.com"}
```
Без действующей сессии (нет, истекла, отозвана, подделана) → `401 Not authenticated`. Гостю этот ответ уже ставит `tabyl_csrf`.

### 3.3. Объявления — `/api/v1/listings`

> Порядок маршрутов: `GET /listings/mine` объявлен **до** `GET /listings/{listing_id}` (5.2).

#### `GET /listings` 🔓 → `200 Page<ListingSummary>`
Публичный каталог: **только `ACTIVE`**, по умолчанию новые сверху (`created_at` по убыванию).

| Параметр | Поведение |
|---|---|
| `q` | подстрока в `title`, `description` **или** `approximate_location` (место), без учёта регистра (кириллица и казахский тоже) |
| `type` | `LOST` / `FOUND` |
| `category` | значение Category |
| `color` | значение Color |
| `city` | **точное** совпадение без учёта регистра и пробелов по краям (`АСТАНА` = `Астана`, но `Аста` ≠ `Астана`); список — `GET /listings/cities` |
| `date_from`, `date_to` | `YYYY-MM-DD`, границы `event_date` включительно; объявления без даты при этом не попадают. `date_from` > `date_to` → `422` |
| `sort` | `newest` \| `event_date` |
| `page`, `page_size` | см. 2.5 |

Пустые `q`/`city` игнорируются; фильтры комбинируются через И. Ничего не найдено → `200` с пустым `items`.

```
GET /api/v1/listings?q=ключи&type=LOST&page=1&page_size=20
```
```json
{
  "items": [
    {
      "id": "2c8833af-a195-4b61-91ad-604e957633a9",
      "type": "LOST",
      "title": "Кілттер жоғалды / Потеряны ключи",
      "category": "KEYS",
      "city": "Астана",
      "status": "ACTIVE",
      "photo_url": null,
      "created_at": "2026-12-01T10:00:00Z"
    }
  ],
  "total": 1,
  "page": 1,
  "page_size": 20
}
```

#### `GET /listings/cities` 🔓 → `200 string[]`
Города, в которых есть `ACTIVE` объявления, по алфавиту. Нужен для выпадающего списка в фильтре.
```json
["Алматы", "Астана", "Қарағанды", "Шымкент"]
```

#### `POST /listings` 🔐 🛡 → `201 ListingDetails`
```json
{
  "type": "LOST",
  "title": "Кілттер жоғалды / Потеряны ключи",
  "category": "KEYS",
  "description": "Жоғалған жері: университет маңы",
  "city": "Астана",
  "approximate_location": "Университет маңы",
  "event_date": "2026-11-30",
  "contact_method": "TELEGRAM",
  "contact_value": "@example_test_contact",
  "contact_consent": true
}
```
Ответ:
```json
{
  "id": "2c8833af-a195-4b61-91ad-604e957633a9",
  "type": "LOST",
  "title": "Кілттер жоғалды / Потеряны ключи",
  "category": "KEYS",
  "city": "Астана",
  "status": "ACTIVE",
  "photo_url": null,
  "created_at": "2026-12-01T10:00:00Z",
  "description": "Жоғалған жері: университет маңы",
  "approximate_location": "Университет маңы",
  "event_date": "2026-11-30",
  "contact_method": "TELEGRAM",
  "contact_value": "@example_test_contact",
  "updated_at": "2026-12-01T10:00:00Z"
}
```
**Правила контакта (2.3):**
- `contact_consent: false` (или не передано) — `contact_method` и `contact_value` **передавать нельзя** → иначе `422 "Contact can be published only with contact_consent=true"`;
- `contact_consent: true` — оба поля обязательны, формат по методу (2.5);
- регистрационный email никогда не подставляется как контакт.

Ошибки: `401`, `422` (в т.ч. `{"detail": "event_date cannot be in the future"}` — строкой).

#### `GET /listings/{listing_id}` 🔓 → `200 ListingDetails`
- `ACTIVE` — видит любой; **контакт** (при согласии автора) — только вошедший, у гостя `contact_method` и `contact_value` = `null` (R-D01, #41);
- `RETURNED` — только автор; остальным `404` (закрытые объявления не раскрываются);
- несуществующий или некорректный id → `404 Listing not found`.

#### `GET /listings/mine` 🔐 → `200 Page<ListingSummary>`
Свои объявления, **и `ACTIVE`, и `RETURNED`**, новые сверху; параметры `page`, `page_size`. Без сессии → `401`.

#### `GET /listings/{listing_id}/matches` 🔓 → `200 ListingMatch[]`
Smart Matching (ЗЖ 5, WBS 1.5; SoW D-02; UAT-06) — правила, без ИИ. Для объявления ищутся объявления **противоположного типа** (LOST ↔ FOUND), только `ACTIVE`, других авторов. Баллы:

| Признак | Баллы |
|---|---|
| та же категория | 40 |
| тот же цвет | 20 |
| тот же город | 15 |
| даты события не дальше 7 дней | 15 |
| общее слово в заголовке (от 4 букв) | 10 |

Показываются до 5 совпадений с баллом **≥ 50**, лучшие первыми. Видимость — как у `GET /listings/{listing_id}` (иначе `404`). Совпадение — только подсказка, решение принимают люди.
```json
[
  {
    "listing": { "id": "…", "type": "FOUND", "title": "Қара рюкзак табылды", "category": "ACCESSORIES", "color": "BLACK", "city": "Астана", "event_date": "2026-11-20", "status": "ACTIVE", "photo_url": "/media/….png", "created_at": "2026-11-21T09:00:00Z" },
    "score": 100,
    "reasons": ["category", "color", "city", "date", "words"]
  }
]
```

#### `PATCH /listings/{listing_id}` 🔐 🛡 → `200 ListingDetails`
Редактирование своего объявления (FR-16, #40). Тело — **любое подмножество** полей `POST /listings`:
`type`, `title`, `category`, `color`, `description`, `city`, `approximate_location`, `event_date`, `contact_consent`, `contact_method`, `contact_value`.
```json
{"title": "Жаңа атау: кілттер"}
```
- результат слияния проверяется **теми же правилами, что при создании** (2.5): длины, enum, согласие на контакт, формат контакта, дата не в будущем → иначе `422`;
- `{"contact_consent": false}` без контакта **снимает** опубликованный контакт;
- `status`, `owner_id`, фото и даты создания здесь не меняются (лишние поля → `422`); статус — через `PATCH /listings/{id}/status`, фото — через `POST /listings/{id}/photo`;
- пустое тело `{}` ничего не меняет (даже `updated_at`);
- гость → `401`; не автор → `403 Only the author can change this listing`; удалённое, закрытое чужое или несуществующее → `404`.

#### `DELETE /listings/{listing_id}` 🔐 🛡 → `204`
Удаление своего объявления (FR-16, #40) — **мягкое**: строка остаётся в БД с `deleted_at`, но объявление пропадает **везде**: из каталога, `GET /listings/mine`, деталей (`404` и для автора), Smart Matching и списка городов. Удалить можно и `ACTIVE`, и `RETURNED`. Фото удаляется с диска, ссылка `/media/...` перестаёт работать.
- гость → `401`; не автор → `403`; повторное удаление или несуществующее → `404`;
- удалённое нельзя изменить или закрыть (`404`).

#### `PATCH /listings/{listing_id}/status` 🔐 🛡 → `200 ListingDetails`
```json
{"status": "RETURNED"}
```
- единственный разрешённый переход — `ACTIVE → RETURNED`; любое другое тело → `422`;
- **идемпотентно**: повторный вызов возвращает то же самое и не меняет даже `updated_at`;
- гость → `401`; не автор → `403 Only the author can change this listing` (для активного) или `404` (для закрытого/несуществующего);
- после этого объявление пропадает из `GET /listings` и из деталей для не-автора, но остаётся в `GET /listings/mine`.

#### `POST /listings/{listing_id}/photo` 🔐 🛡 → `200 ListingDetails`
`multipart/form-data`, поле **`image`**. Одна фотография на объявление: повторная загрузка заменяет её и удаляет старый файл.

```bash
curl -b cookies.txt -H "X-CSRF-Token: <tabyl_csrf>" \
     -F "image=@photo.jpg" http://localhost:5173/api/v1/listings/<id>/photo
```
Ответ — ListingDetails с `"photo_url": "/media/b85c14a343844bbd806ca25bb7fe8a1b.png"`.

Обработка файла (2.3, 6.3, 11.2):
- тип определяется по **байтам** (Pillow), а не по имени и `Content-Type`; настоящий PNG с именем `x.jpg` сохранится как `.png`;
- принимаются только JPEG, PNG, WebP; размер ≤ 5 MiB проверяется до декодирования; лимит 40 Мп против decompression bomb;
- изображение **пересобирается из пикселей**: EXIF, GPS и любые метаданные удаляются, ориентация EXIF применяется заранее;
- имя файла — случайный UUID; имя пользователя и путь в контейнере не раскрываются;
- при ошибке ничего не сохраняется.

Ошибки: `401`, `403`, `404`, `413 {"detail": "Image is larger than 5 MiB"}`, `415 {"detail": "Unsupported image: use JPEG, PNG or WebP"}`, `422` (нет поля `image`).

---

## 4. Хранение данных — что видит API

API не зависит от СУБД: сервисы работают через протоколы `UserRepository`, `SessionRepository`, `ListingRepository` (`backend/app/services/storage.py`). Данные хранятся в **SQLite** (репозитории Нурбека `backend/app/db`, схема через Alembic, подключено в #27). Поиск `q` и фильтр `city` без учёта регистра работают и для кириллицы. Мягко удалённые объявления (`deleted_at`, миграция 0003) репозитории не возвращают ни в одном списке.

Фото хранятся в `TABYL_MEDIA_DIR` (Docker volume `/app/media`) — **только для учебного демо** (6.3).

## 5. Настройки backend, влияющие на контракт

| Переменная | По умолчанию | Влияние |
|---|---|---|
| `TABYL_ENV` | `development` | `production` скрывает `/docs` и `/openapi.json`; вне `development` cookie `Secure`; в `development` разрешён Origin Vite |
| `TABYL_ALLOWED_ORIGINS` | `[]` | дополнительные Origin для изменяющих запросов (JSON-список), никогда `*` |
| `TABYL_SESSION_TTL_DAYS` | `7` | срок сессии |
| `TABYL_LOGIN_MAX_FAILURES` / `TABYL_LOGIN_MAX_FAILURES_PER_IP` / `TABYL_LOGIN_WINDOW_MINUTES` | `5` / `20` / `15` | rate limit входа |
| `TABYL_MAX_PHOTO_BYTES` | `5242880` | лимит фото |

## 6. История изменений

| Версия | Дата | Что | PR |
|---|---|---|---|
| 0.1 | 01.12.2026 | health, ошибки, OpenAPI | #6 |
| 0.1 | 01.12.2026 | auth: register / login / logout / me | #7 |
| 0.1 | 01.12.2026 | создание и детали объявления | #8 |
| 0.1 | 01.12.2026 | каталог: поиск, фильтры, пагинация | #9 |
| 0.1 | 01.12.2026 | мои объявления, статус `RETURNED` | #10 |
| 0.1 | 01.12.2026 | фото и `/media` | #11 |
| 0.1 | 01.12.2026 | CSRF + Origin, `GET /auth/csrf`, rate limit входа, ротация CSRF после login/logout | #18 |
| 0.2 | 02.12.2026 | контакт в `GET /listings/{id}` только для вошедших (риск R-D01) | #41 |
| 0.2 | 02.12.2026 | `PATCH` и `DELETE /listings/{id}` (FR-16), мягкое удаление `deleted_at` (миграция 0003) | #40 |

Отличия от предложения в master plan 5: добавлен `GET /auth/csrf` и код `429` у `login`; описаны тексты ошибок, форматы контактов и запрет даты в будущем — всё по договорённости с Нурболом, форма фронта проверяет то же самое.
