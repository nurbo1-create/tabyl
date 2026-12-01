# Tabyl — frontend

React + TypeScript + Vite. Owner: Нурбол (master plan, section 8.A).

## Commands

```bash
cd frontend
npm ci            # install exact versions from package-lock.json
npm run dev       # http://localhost:5173, proxies /api and /media to the backend
npm run dev:mock  # same UI on synthetic data, with a visible MOCK ONLY banner
npm test          # Vitest + Testing Library
npm run build     # type check + production build into dist/
```

The dev server proxies `/api` and `/media` to `http://localhost:8000`. Point it elsewhere with
`API_PROXY_TARGET=http://host:port npm run dev`. The browser always talks to one origin, so the
session cookie stays `HttpOnly` and no API URL is baked into the bundle.

## Structure

```text
src/
  app/          router (routes.tsx) and providers (App.tsx)
  api/          typed client for /api/v1 (contract v0.1), ApiProvider, MOCK ONLY adapter
  features/     feature components (listings: card, badges, photo frame)
  lib/          small helpers (useAsync, date formatting)
  components/   shared layout and UI pieces
  pages/        one component per route from master plan section 7
  i18n/         kk (default) and ru dictionaries, I18nProvider, useI18n
  styles/       design tokens and global styles
tests/          Vitest tests
```

## Conventions

- Every user-facing string goes through `t('key')`; add the key to both `kk.ts` and `ru.ts`
  (a test fails if the dictionaries diverge).
- Visual style: warm monochrome, 1px `#EAEAEA` borders, colour only for meaning
  (LOST / FOUND / RETURNED, feedback). Tokens live in `src/styles/tokens.css`.
- Fonts are system stacks so Kazakh letters always render and the demo works offline.
- The real API is the default. `VITE_API_MODE=mock` (used by `npm run dev:mock`) switches to
  synthetic data from `src/api/mockListings.ts` and shows a MOCK ONLY banner; never ship a build
  with it on.
- Contacts are shown only on the details page and only when the API returns them (the author gave
  `contact_consent`); links are built only from values that match the declared method.
- Pages that are not built yet show an `InProgress` note with their task id, so a placeholder is
  never mistaken for a working feature.
