# Trivy: PR #29 follow-up

## Толық есепті қайта қарау, 2026-12-03 (#54)

| | |
|---|---|
| Кім | **Claude (AI көмекші)**, Нурболдың тапсырмасы бойынша (#54 иесі — Амир) |
| Дерек | `main` `5bbe2db` (PR #58), [Security checks run 47123428916](https://github.com/nurbo1-create/tabyl/actions/runs/47123428916), job `backend-image`, Trivy 0.58.2, бейне `python:3.12-slim` негізінде (Debian 13.8) |
| Нәтиже | Толық есеп: **53 HIGH, 0 CRITICAL**. Түзетуі барлар (`--ignore-unfixed`): **0**, gate өтті. Python пакеттерінде Trivy табылған мәселе көрсетпеді; `pip-audit` және `npm audit --audit-level=high` сол run-да өтті |

53 жол — бұл 13 бөлек CVE, олар бірнеше Debian пакетінде қайталанады. Ешқайсысында Fixed Version жоқ, яғни қазір жаңартып жоюға болмайды. Әр CVE бойынша Tabyl-ға қатысы:

| CVE | Пакет | Не туралы | Tabyl-ға қатысы |
|---|---|---|---|
| CVE-2026-76642, CVE-2026-78408, CVE-2026-78409, CVE-2026-78410 | util-linux (bsdutils, libblkid1, libmount1, mount, login т.б., 9 пакет) | `mount`, `nsenter` арқылы артықшылықты көтеру | Контейнерде `mount`/`nsenter` шақырылмайды, процесс root емес `tabyl` пайдаланушысымен жүреді. Тәуекел төмен |
| CVE-2026-54369 | libacl1 | symlink арқылы артықшылықты көтеру | ACL функцияларын қолданба шақырмайды. Төмен |
| CVE-2025-69720 | ncurses (libncursesw6, libtinfo6, ncurses-base) | buffer overflow | Терминал интерфейсі жоқ. Төмен |
| CVE-2026-119373, CVE-2026-119374 | libsqlite3-0 | FTS5 индексі арқылы DoS / код орындау | Tabyl SQLite-ты Python `sqlite3` арқылы қолданады, бірақ FTS5 кестелері жоқ (`backend`-те `fts5` іздеу нәтижесі бос). Төмен, бірақ SQLite біздің дерекқор болғандықтан түзету шыққанда бірінші жаңартылады |
| CVE-2026-119379 | libsqlite3-0 | session changeset арқылы код орындау | Session extension қолданылмайды. Төмен |
| CVE-2026-107494, CVE-2026-124709 | openssl (libssl3t64, openssl, openssl-provider-legacy) | QUIC арқылы DoS | Backend QUIC/HTTP3 қолданбайды. Төмен |
| CVE-2026-16742 | systemd (libsystemd0, libudev1) | systemd-homed арқылы артықшылықты көтеру | Контейнерде systemd-homed іске қосылмайды. Төмен |
| CVE-2026-9538 | perl-base | Archive::Tar арқылы DoS | Perl қолданбада жоқ. Төмен |

Шешім: тәуекел қабылданады (оқу MVP-і, деплой жоқ). Gate өзгермейді: түзетуі бар HIGH/CRITICAL пайда болса, `backend-image` job құлайды. Келесі қайта қарау: әр релиз алдында немесе Debian түзетулері шыққанда.

Шектеу: бұл CI логындағы есепті талдау. Әр CVE-нің толық сипаттамасы оқылмаған, қорытынды кодта осы функциялардың қолданылмауына негізделген.

## Recheck after image changes — 2026-12-03

The image built from commit `d811a48` plus the Dockerfile change in this commit
upgrades available Debian packages and removes pip after installing the app.
Trivy 0.58.2 reported **PASS** with `--ignore-unfixed`: 0 fixable HIGH/CRITICAL
findings. The full scan reported **53 HIGH**, 0 CRITICAL Debian package findings;
the full report remains visible in the workflow. These are scanner findings,
not necessarily distinct CVEs. The remaining unfixed findings retain the
limited educational-demo risk acceptance described in security-check.md and
must be reviewed again as fixes become available. The app started healthy and
the local browser smoke test passed on this image. Removing pip reduces runtime
tools and removes the SBOM that caused the setuptools attribution; it does not
prove that the earlier attribution was a false positive.

GitHub Actions on the current PR head is still unconfirmed. Local scan results
do not guarantee future builds or CI will pass.

## Earlier scan before image changes

On 2026-12-03 (UTC+05), the backend image at commit `642cb6e` was built locally. Trivy 0.58.2 with `--severity HIGH,CRITICAL --ignore-unfixed --exit-code 1` returned **FAIL**: two fixable HIGH findings remained, `CVE-2026-124851` in Debian `libzstd1` and `CVE-2025-47273` attributed to setuptools. A subsequent `docker build --pull` still selected base digest `sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016`; a new scan of that rebuilt image has not been recorded here.

The workflow prints a complete HIGH/CRITICAL report without gating, then gates separately on findings with available fixes. Unfixed issues remain visible in the full report and retain the educational-demo risk described in [security-check.md](../security-check.md). The earlier setuptools attribution to pip's SBOM is discussed there; it has not been established to be a false positive. Track follow-up in [#54](https://github.com/nurbo1-create/tabyl/issues/54).
