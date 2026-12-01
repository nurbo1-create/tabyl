# Browser smoke test

This test uses the real frontend and API with synthetic data. Run it only
against a disposable local or test instance: it creates a user and listing.
With `TABYL_E2E_COMPOSE_PROJECT` set to a disposable Compose project name,
the test runs `docker compose restart backend`, verifies the session, logs out
and back in, and verifies the user and listing survived via SQLite. Never set
this variable to a project with valuable data or active users.

Start the application with `docker compose up --build -d` from the repository
root. Then, in this directory, run `npm ci`, `npx playwright install chromium`
and `npm test`. The default address is `http://localhost:5173`; override it
with `TABYL_E2E_URL` for a separate test instance. The CI workflow starts and
removes its own isolated Compose environment.
Without `TABYL_E2E_COMPOSE_PROJECT`, the test does not check persistence.

The smoke scenario covers registration and login, listing creation, searching,
marking the listing as returned, and confirming it disappears from the public
catalog while remaining in the author's list. The full demo scenario and its
additional checks are documented in `docs/demo.md`.
