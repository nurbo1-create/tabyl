# `main` қорғанысын нақты тексеру (#55)

| | |
|---|---|
| Күні | 2026-12-03, 19:15–19:20 (UTC+05:00) |
| Кім | **Claude (AI көмекші)**, Нурболдың тапсырмасы бойынша (#55 иесі — Амир) |
| Ереже | Ruleset «Protect main — owner merges pull requests», active, `refs/heads/main` |

## Ереже баптаулары (API-ден)

- Тек Pull Request арқылы, кемінде 1 approve (`required_approving_review_count: 1`).
- Міндетті тексерулер: `Backend checks`, `Frontend checks` (GitHub Actions).
- `main`-ді жоюға, force-push жасауға және тікелей push-қа тыйым.
- Айналып өту (bypass): тек Repository admin рөлі (Нурбол), тек PR ішінде.

## Тексерулер

| # | Не тексерілді | Нәтиже | Дәлел |
|---|---|---|---|
| 1 | PR ашқанда тексерулер іске қосыла ма | Иә. PR #58 және #59-да `CI`, `Security checks`, `Browser smoke test` `pull_request` оқиғасымен іске қосылды | [#58 CI](https://github.com/nurbo1-create/tabyl/actions/runs/47123402607), [#59 CI](https://github.com/nurbo1-create/tabyl/actions/runs/47124422473) |
| 2 | Міндетті тексеру қызыл болса, біріктіруге бола ма | Жоқ. PR #59-да бір тест әдейі құлатылды: `Backend checks` — failure, GitHub «Merging is blocked» көрсетті, «Merge pull request» батырмасы белсенді емес. PR біріктірілмей жабылды | [PR #59](https://github.com/nurbo1-create/tabyl/pull/59), [құлаған job](https://github.com/nurbo1-create/tabyl/actions/runs/47124422473/job/144316833409), [скриншот](branch-protection-probe-pr59.jpg) |
| 3 | Тексерулер жасыл, бірақ approve жоқ болса | Бұғатталған. PR #51: `Backend checks` және `Frontend checks` сәтті, review жоқ, API `mergeable_state: blocked` | [PR #51](https://github.com/nurbo1-create/tabyl/pull/51) |

## Табылған кемшіліктер

1. **Админ айналып өте алады.** Нурболдың аккаунтында «Merge without waiting for requirements to be met (bypass rules)» белгісі бар. PR #58 (тек құжаттар) осылай 14:09:09Z-де біріктірілді, оның тексерулері сол кезде әлі аяқталмаған еді; кейін бәрі сәтті өтті. Ұсыныс: bypass тек апатты жағдайда, себебі PR-да жазылады.
2. **Security және browser smoke міндетті емес.** `Security checks` және `Browser smoke test` PR-да көрінеді, бірақ қызыл болса біріктіруді тоқтатпайды. Ұсыныс: ruleset-ке `python-dependencies`, `frontend-dependencies`, `backend-image`, `browser` тексерулерін міндетті етіп қосу (баптауды Нурбол өзгертеді).

## Тексерілмегені

Админ емес қатысушының (Абыл, Нурбек, Амир) аккаунтынан біріктіруге тырысу жасалмады: олардың аккаунтына қолжетімділік жоқ. Олар үшін bypass белгісі болмауы керек, бұл ереже баптауынан шығады, бірақ тәжірибемен расталмаған.
