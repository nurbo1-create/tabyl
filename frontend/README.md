# Tabyl — frontend

React + TypeScript + Vite. Owner: Нурбол (master plan, section 8.A).

## Commands

```bash
cd frontend
npm ci            # install exact versions from package-lock.json
npm run dev       # http://localhost:5173, proxies /api and /media to the backend
npm run dev:mock  # same UI on synthetic data, with a visible MOCK ONLY banner
npm run typecheck # TypeScript only
npm test          # Vitest + Testing Library (jsdom), no backend needed
npm run build     # type check + production build into dist/
```

Requirements: Node.js 20+ (tested on 22 and 26). Run against the real API: start the backend
first (`cd backend && uvicorn app.main:app --port 8000`, see `backend/README.md`), then
`npm run dev`.

The dev server proxies `/api` and `/media` to `http://localhost:8000`. Point it elsewhere with
`API_PROXY_TARGET=http://host:port npm run dev`. The browser always talks to one origin, so the
session cookie stays `HttpOnly` and no API URL is baked into the bundle.

## Structure

```text
src/
  app/          router (routes.tsx) and providers (App.tsx)
  api/          typed client for /api/v1 (contract v0.1), ApiProvider, MOCK ONLY adapter
  features/     feature components (auth: session, guards, forms; listings: card, badges, photo frame)
  lib/          small helpers (useAsync, date formatting, document title)
  components/   shared layout and UI pieces
  pages/        one component per route from master plan section 7
  i18n/         kk (default) and ru dictionaries, I18nProvider, useI18n
  styles/       design tokens and global styles
tests/          Vitest tests (one file per page or concern, see below)
```

## Tests

`npm test` runs everything below in jsdom against fakes or the in-memory mock; nothing needs a
server. Each file covers one area of the master plan:

| File | What it checks |
|---|---|
| `routes.test.tsx` | every route from section 7 renders in the layout; 404; active nav item |
| `layout.test.tsx` | skip link, mobile menu (open, close on navigation, Escape), focus moves to the page after navigation, tab title per page and language |
| `i18n.test.tsx` | KK default, switch to RU and back, choice remembered, both dictionaries have the same keys |
| `catalog.test.tsx` | catalog loading / empty / error / retry, pagination |
| `filters.test.tsx` | search and filters write the URL and the API query, reset, invalid URL values ignored |
| `details.test.tsx` | details page, contact only with consent, safe contact links, 404 |
| `newListing.test.tsx` | form validation, consent and contact, photo type/size, upload after create, 401, translated file button |
| `auth.test.tsx` | login/register validation, 401/409/429/network messages, guard + return path, `/auth/me` on start, logout, open-redirect protection |
| `myListings.test.tsx` | own listings incl. RETURNED, confirm → PATCH → UI update, cancel, failure, empty, expired session |
| `api.test.ts` | HTTP client paths and cookies, FastAPI error bodies, CSRF header, mock backend access rules |
| `fileNames.test.ts` | no two source files differ only by letter case (breaks Windows/macOS) |

## Browser scenarios for E2E (OPS-05)

The steps the UI supports for scenario 4.1, with the selectors a Playwright test can rely on. Use only
synthetic data (`user@example.com`, `@example_test_contact`).

1. `/register`: fill `#register-display-name`, `#register-email`, `#register-password` (8+ chars), submit.
   The app signs in and opens `/`; the header shows «Сіз: <name>» and a «Шығу» button.
2. `/listings/new`: choose `#listing-type-LOST` or `#listing-type-FOUND`, fill `#listing-title`,
   `#listing-category`, `#listing-description`, `#listing-city`; optional `#listing-photo`
   (JPEG/PNG/WebP ≤ 5 MB) and contact (`input[name=contact_consent]` then `#listing-contact-value`).
   Submit opens `/listings/<id>` with a success notice.
3. `/`: the new listing is in the catalog; search `#filter-q` / filters narrow it down.
4. `/my-listings`: «Қайтарылды деп белгілеу» → «Иә, қайтарылды» marks it RETURNED; it disappears
   from `/`.
5. «Шығу» logs out; `/my-listings` then redirects to `/login`.

The UI language defaults to Kazakh; select RU with the «Рус» button (`aria-label="Русский"`).

## Conventions

- Every user-facing string goes through `t('key')`; add the key to both `kk.ts` and `ru.ts`
  (a test fails if the dictionaries diverge).
- Visual style: warm monochrome, 1px `#EAEAEA` borders, colour only for meaning
  (LOST / FOUND / RETURNED, feedback). Tokens live in `src/styles/tokens.css`.
- Fonts are system stacks so Kazakh letters always render and the demo works offline.
- The real API is the default. `VITE_API_MODE=mock` (used by `npm run dev:mock`) switches to
  an in-memory backend (`src/api/mockBackend.ts`: listings + auth sharing one session) and shows a
  MOCK ONLY banner; never ship a build with it on. Mock demo account: `demo@example.com` /
  `demo-password` (synthetic, shown on the login page only in mock mode).
- Auth: the session is an HttpOnly cookie owned by the backend. The frontend never reads or stores a
  token; `AuthProvider` only keeps what `GET /auth/me` returned. `/listings/new` and `/my-listings`
  are behind `RequireAuth`, which sends guests to `/login` and back.
- CSRF (BE-03, double submit): on POST/PATCH/PUT/DELETE the client copies the `tabyl_csrf` cookie
  into the `X-CSRF-Token` header when the backend has set it (`src/api/http.ts`).
- Keyboard: skip link, visible focus ring, Escape closes the mobile menu, focus moves to the page
  after each navigation, and the tab title names the current page.
- Never name two files in one folder so that they differ only by letter case (`AuthForm.tsx` and
  `authForm.ts` broke Windows); `tests/fileNames.test.ts` guards this.
- Contacts are shown only on the details page and only when the API returns them (the author gave
  `contact_consent`); links are built only from values that match the declared method.
