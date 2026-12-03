# Tabyl: QA matrix and release checklist

## Local recheck — 2026-12-03 (UTC+05)

On PR #29 base commit `4192d99` plus the CSRF-wait test change in this commit,
the real frontend and backend were started in an isolated Compose project on
ports 15173/18080 because port 8000 was occupied. Backend health returned HTTP
200. Playwright 1.56.1: **PASS**, 1 test (registration, listing creation,
search and return). This run did not restart the backend: SQLite persistence
for this particular run is **NOT RUN**. A first run exposed a registration
race before the CSRF cookie was available (403); the repeated run passed after
the test waited for that cookie. A separate first attempt used an invalid Vite
host and timed out; it does not establish an application failure.

On commit `d811a48` plus the Dockerfile change in this commit, the rebuilt
backend started healthy and the browser smoke test passed again (1 test).
SQLite persistence: **PASS** via API with synthetic data in this isolated
project: registered user, logged in, created listing
`e86079d1-25d2-4880-b1c3-f2e72c24c5e8`, restarted backend, logged in again and
retrieved the same user and listing. The first API attempt registered a user
but failed to create a listing because it had not logged in; the successful
attempt added that step. This persistence check is separate from the browser run.

Trivy 0.58.2 gated scan after the Dockerfile change: **PASS**, 0 fixable
HIGH/CRITICAL; full scan: 53 unfixed HIGH. Earlier scan: **FAIL**, two fixable
HIGH findings. See [Trivy follow-up](security/trivy-follow-up.md). GitHub
Actions for the latest PR head: **NOT RUN / unconfirmed** as no corresponding
run was returned.

Owner: DevOps / QA. Record the exact commit, environment, date and evidence for each run. Use synthetic data only. PASS applies only to the stated check and revision, not to the entire MVP. Re-run after relevant changes.

## Recorded checks — 2026-12-01

### Recheck on PR #29 commit `df939a9`

| Check | Result | Evidence / scope |
| --- | --- | --- |
| SQLite persistence in Docker | PASS | Fresh isolated Compose project on Windows Docker Desktop: `docker compose up --build`, synthetic registration and listing, `docker compose restart backend`, log out and log in again; the user and listing remained and the listing could be marked returned. Playwright passed locally and in [Actions](https://github.com/nurbo1-create/tabyl/actions/runs/46655265783). |
| E2E smoke | PASS | Real UI, API and SQLite, including backend restart and a fresh login; [Actions run](https://github.com/nurbo1-create/tabyl/actions/runs/46655265783). This smoke does not cover every item in the full acceptance matrix. |
| Dependency security | PASS | Python and frontend dependency audit jobs succeeded in [security run](https://github.com/nurbo1-create/tabyl/actions/runs/46655266026). This does not verify the application's own code. |
| Docker image security | FAIL | Trivy reported 54 HIGH Debian package findings and one HIGH setuptools finding on an image built with freshly pulled `python:3.12-slim`; see [security run](https://github.com/nurbo1-create/tabyl/actions/runs/46655266026) and `docs/security-check.md` for scope, risk and follow-up. |

Local Compose smoke used branch chore/ops-01-compose-ci at db9a967 plus the SQLite volume changes subsequently proposed in [PR #24](https://github.com/nurbo1-create/tabyl/pull/24). API integration with SQLite was not present in that build.

| Check | Result | Evidence / scope |
| --- | --- | --- |
| PR #24 CI | PASS | [Run 46648747077](https://github.com/nurbo1-create/tabyl/actions/runs/46648747077) passed for commit 224ccb0: backend checks and frontend tests/build. |
| Compose configuration and startup | PASS | Local Windows Docker Desktop: Compose config validated; backend healthy and frontend returned HTTP 200. |
| SQLite volume write and restart | PASS | A separate synthetic SQLite file was written as the backend container user and read after backend restart. This does not verify application persistence. |
| Frontend dependency audit | PASS | npm audit --audit-level=high in the local frontend container reported 0 vulnerabilities on 2026-12-01. This is not a backend, container-image, or complete security audit. |
| Registration via API proxy | PASS | Using synthetic data through localhost:5173, registration returned 201, login 200, listing creation 201, search found the listing, marking returned returned 200 and removed it from active search, logout returned 204, and protected access then returned 401. CSRF cookie/header and local Origin were used. This checks the API with in-memory storage, not the browser workflow or SQLite persistence. |
| Registration via in-app browser | INVESTIGATE | Registration returned 403. A separate local HTTP request with CSRF returned 201; cause and behaviour in a normal browser remain unconfirmed. Do not treat this as a full application pass. |
| End-to-end scenario with SQLite | NOT RUN | DB-04 repositories and API integration were not in the tested build. A successful volume test is not an end-to-end persistence test. |

## Acceptance matrix

Run against an isolated environment using a known commit. Record result and link logs or PR run for each item.

Update, 2026-12-01: PR #29 commit `8bfb885` passed the Playwright smoke test locally
on Windows Docker Desktop with SQLite: a synthetic user created an item, the backend
container was restarted, and the item and authenticated session remained usable.
The test then marked the item returned and verified its catalog visibility. This
also passed in [GitHub Actions](https://github.com/nurbo1-create/tabyl/actions/runs/46653954436).
This does not cover all cases in the matrix below. The previous browser 403 was reproduced
against a stale frontend; a fresh frontend completed registration successfully.

| Area | Procedure and expected result | Status |
| --- | --- | --- |
| Startup | Follow README on a clean environment; frontend, backend health and dependencies start. | NOT RUN on a clean machine |
| Registration and session | Register a synthetic user; reject duplicate email and wrong password; log in and log out. | NOT RUN as complete browser scenario |
| Create and display | Authenticated user creates LOST/FOUND listing with valid fields; verify details and explicit contact consent. | NOT RUN |
| Photo | Upload valid JPEG/PNG/WebP; verify invalid type and >5 MiB rejected, metadata stripped. | NOT RUN |
| Search and filters | Search and filter by type/category/city; check empty results and pagination. | NOT RUN |
| Access control | Unauthenticated and non-owner requests cannot create or change another user's listing. | NOT RUN |
| Return | Owner marks listing returned; it disappears from active catalog; repeated action is safe. | NOT RUN |
| SQLite persistence | After DB-04 API integration, create user and listing, restart backend and verify both persist using the same volume. | PASS locally and in Actions on PR #29 commit df939a9; see recheck above |
| Languages and mobile | Verify KK/RU switch, forms, navigation and readable layout on mobile and desktop. | NOT RUN |
| Security scans | Run agreed free dependency scan for frontend and backend and review image findings. Record tool, time and findings. | Dependency audits PASS; image scan FAIL, with limited demo risk documented in `docs/security-check.md`. |
| CI | Open PR; verify all required jobs finish successfully for its latest head. | Per-PR; see Actions |

## Release checklist

- [ ] Changes reviewed by another team member; required PRs merged by an authorized person.
- [ ] CI green on the exact release commit and no unresolved critical findings.
- [ ] SQLite/API integration and migration path confirmed with backend and database owners.
- [ ] End-to-end scenario and restart persistence verified with synthetic data in a fresh test environment.
- [ ] QA matrix updated with actual results, commit and evidence; failures and limitations documented.
- [ ] README and demo commands reproduced; no secrets or personal data committed.
- [ ] Team agrees to the demo and release; no public deployment without separate approval.

Do not run docker compose down -v against data you want to keep: it deletes named volumes including the SQLite database and media.
