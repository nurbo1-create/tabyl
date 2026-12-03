> **Дереккөз:** ЗЖ 10, Нурболдың жеке есебі (03.11.2026). Мәтін .docx есептен Markdown-ға өзгеріссіз көшірілді (02.12.2026). Код бойынша нақты жағдай — [docs/weeks.md](../weeks.md).

> **03.12.2026 жаңарту.** Есептің мәтіні өзгертілмеді. 2-бөлімдегі NOT VERIFIED / PENDING жолдары енді тексерілді:
>
> | Талап | Нәтиже | Дәлел |
> |---|---|---|
> | PR required, 1 approval, force push және жоюға тыйым | Ruleset «Protect main — owner merges pull requests» белсенді | [branch-protection-check.md](branch-protection-check.md), 6-бөлім төменде ([#63](https://github.com/nurbo1-create/tabyl/pull/63)) |
> | Required CI checks | `Backend checks`, `Frontend checks` | [#63](https://github.com/nurbo1-create/tabyl/pull/63) |
> | Қызыл CI біріктіруді бұғаттай ма | Иә, тәжірибемен тексерілді: PR #59 | [branch-protection-check.md](branch-protection-check.md) |
> | Review comments resolved | Қосылмаған: ruleset-те `required_review_thread_resolution: false` | GitHub API, 03.12.2026 |
> | DORA метрикалары | 46 біріктіру; lead time медиана 0,6 сағ, p85 6,3 сағ; change failure rate 5/46 = 10,9 %; `main`-де CI бір рет те қызармаған | [dora-report.md](dora-report.md), скрипт [scripts/dora.py](../../scripts/dora.py), анықтамалар вики «Команда процесі» |
>
> **Жақсарту, сандық мақсатпен.** 46 біріктірудің 18-і CI қосылғанға дейін ([#17](https://github.com/nurbo1-create/tabyl/pull/17)) өтті. Мақсат: 04.12.2026-дан кейінгі PR-лардың 100 %-ы жасыл CI-мен біріктіріледі, change failure rate 10 %-дан төмен. Қайта санау: `python scripts/dora.py`, 10.12.2026.
>
> **Әлі жоқ.** Rollback чек-парағында шешімді кім және неше минутта қабылдайтыны жазылмаған; релиз репетициясы өткізілмеген (деплой жоқ).

10-ЗЕРТХАНАЛЫҚ ЖҰМЫС БОЙЫНША ЖЕКЕ ЕСЕП

Нурболдың бөлігі: Branch Protection, Code Review, Release Plan және Rollback

Орындаған: Нурпейсов Нурбол
Жоба: Tabyl
Күні: 03.11.2026

## 1. Жұмыстың мақсаты және менің рөлім

ЛЗ №10 мақсаты — GitHub репозиторийінде CI/CD құру, негізгі тармақты қорғау, DORA метрикаларын нақты деректермен көрсету және релизді басқару жоспарын дайындау. Менің жеке жауапкершілігім екі бөліктен тұрады: негізгі тармақты қорғау мен PR Review ережелерін жобалау; релиз және кері қайтару (rollback) тәртібін дайындау. CI/CD іске қосу — Абылдың, метрикаларды жинау — Нурбек пен Амирдің бағыттары.

Есептің мәртебесі — DRAFT. Құжаттар толық дайындалды, бірақ нақты Tabyl GitHub репозиторийінде ережелер қосылғаны және релиз өткізілгені әлі расталған жоқ. Нақты әрекеттер болған соң evidence URL мен скриншоттар енгізіледі.

## 2. Branch Protection және Code Review

Негізгі идея: main тармағына кез келген адам тікелей өзгеріс енгізбейді. Әр өзгеріс жеке branch-та дайындалып, Pull Request арқылы ұсынылады. PR-ды автордан басқа кемінде бір адам тексереді. Lint, test, build, security checks сәтті аяқталғаннан кейін ғана merge жасау ұсынылады. Міндетті check атауы Абыл жасаған GitHub Actions workflow шынымен іске қосылған соң анықталады.

| Ұсынылатын ереже | Неге керек | Мәртебе |
|---|---|---|
| PR required | Өзгерісті негізгі кодтан бөлек қарап шығу | NOT VERIFIED |
| 1 independent approval | Бір адамның қатесін екінші адам ерте анықтау | NOT VERIFIED |
| Required CI checks | Линтер, тест, build, scan өткенін тексеру | PENDING ABYL |
| No force push/delete | Негізгі тармақ тарихын сақтау | NOT VERIFIED |
| Review comments resolved | Ашық ескертулерді назардан тыс қалдырмау | NOT VERIFIED |

## 3. Release Plan және Go/No-Go

Release — пайдаланушыға немесе демонстрациялық ортаға белгілі бір бекітілген нұсқаны шығару. Біздің жоспар R0 — базалық login және хабарландыру ағыны; R1 — іздеу/сүзгілер; R2 — тұрақтандыру, UAT және релизге дайындық. Бұл реттілік ұсыныс қана, нақты мерзім ЛЗ №5 пен ЛЗ №9 трекерінде келісілген жоспарға сай бекітіледі.

| Релиз | Мазмұн | Мерзім | Күй |
|---|---|---|---|
| R0 | Login + жоғалған/табылған зат туралы хабарландыру | TBD | PLANNED |
| R1 | Іздеу, сүзгі және мақұлданған фото сценарийі | TBD | PLANNED |
| R2 | QA, қауіпсіздік, UAT, rollback дайындығы | TBD | PLANNED |

Go/No-Go — релизді шығаруға рұқсат беру не тоқтату шешімі. Go үшін review, тест, build, security scan, релиз нұсқасы, smoke test және rollback дайындық дәлелдері қажет. Критикалық ақау, жасалмаған backup немесе белгісіз artifact болса, No-Go таңдалады.

## 4. Rollback жоспары

Rollback — жаңа нұсқа дұрыс жұмыс істемеген кезде алдыңғы белгілі тұрақты нұсқаға қайта оралу. Мысалы, релизден кейін пайдаланушы кіре алмаса немесе хабарландыру жариялау тоқтаса, оқиға тіркеледі; команда жаңа релиздерді уақытша тоқтатады; алдыңғы тексерілген artifact/tag қайта орналастырылады; login, search және publish smoke tests өткізіледі. Қайтару уақыты, жауапты адам, әсер және нәтиже журналға жазылады.

Деректер қорын ескі backup-тан автоматты қалпына келтіруге болмайды: бұл жаңа деректерді жоғалтуы мүмкін. Алдымен миграцияның кері үйлесімділігі, backup сапасы және ықтимал data loss бағаланады. Тек расталған recovery процедурасы қолданылуы тиіс.

## 5. Қорғауға арналған терминдер сөздігі

| Термин | Қарапайым түсіндірме | Tabyl мысалы |
|---|---|---|
| GitHub Repository | Жоба коды мен өзгерістер тарихы сақталатын ортақ қойма. | Tabyl репозиторийі |
| Branch | Негізгі кодқа әсер етпей жұмыс істеуге арналған жеке тармақ. | feature/US-02-lost-ad |
| main / default branch | Жобаның негізгі код тармағы. Атауы нақты репозиторийден тексеріледі. | main — алдын ала жорамал |
| Branch Protection | Негізгі тармаққа кім және қалай өзгеріс енгізетінін шектейтін GitHub ережелері. | main-ға тікелей push-ты шектеу |
| Ruleset | Бір немесе бірнеше GitHub branch үшін қолданылатын ережелер жинағы. | PR approval талап ету |
| Pull Request (PR) | Жеке branch-тағы өзгерісті тексеріп, main-ға қосуға арналған өтінім. | US-02 функциясының PR-ы |
| Code Review | Басқа қатысушының код/өзгерісті оқып, сапасын тексеруі. | Абыл PR-ін Нурбек қарайды |
| Reviewer / Approval | Өзгерісті тексеретін адам және оның мақұлдауы. | 1 independent approval |
| Merge | PR өзгерістерін негізгі тармаққа біріктіру. | Тексерілген feature main-ға өтті |
| Commit / SHA | Код өзгерісінің жазбасы және бірегей идентификаторы. | Релиз дәл қай нұсқадан жиналғанын көру |

## 5. Терминдер сөздігі (жалғасы)

| Термин | Қарапайым түсіндірме | Tabyl мысалы |
|---|---|---|
| CI | Код өзгергенде линтер, тест және build-ты автоматты жүргізу. | PR ашылғанда тест іске қосылады |
| CD | Дайын нұсқаны орталарға жеткізу/орналастыру процестерін автоматтандыру. | Staging-ке deploy жасау |
| GitHub Actions | GitHub ішіндегі automation/workflow жүйесі. | Абылдың ci.yml файлы |
| Required Status Check | Merge алдында өтуі міндетті автоматты тексеріс. | Нақты test job атауы |
| Linter | Кодтың жазылу қателерін немесе стиль ауытқуын табатын құрал. | Қате импортты анықтау |
| Build Artifact | Build нәтижесінде алынған файл/пакет/образ. | Тексерілген қолданба пакеті |
| Release | Белгілі нұсқаны командаға не пайдаланушыға шығару. | R0 demo baseline |
| Release Window | Жаңарту жүргізуге алдын ала бөлінген уақыт. | Команда бекіткен кешкі аралық |
| Go/No-Go | Релизді бастауға бола ма деген ресми шешім. | CI қызыл болса No-Go |
| Deployment | Қолданбаның нақты ортаға орнатылуы. Artifact жүктеу деплой емес. | Стендке жаңа нұсқаны орналастыру |
| Staging / Demo | Production-ға дейін тексеру және көрсету ортасы. | Tabyl тест стенді |
| Production | Соңғы пайдаланушылар жұмыс істейтін нақты орта. | Нақты бар-жоғы әзірге расталмаған |
| Smoke Test | Жаңартудан кейін ең маңызды функциялардың жұмысын жылдам тексеру. | Login, publish, search |
| Rollback | Қате релизден бұрынғы тұрақты нұсқаға қайта оралу. | Жаңартудан соң login істемесе |
| Backup | Деректі жоғалтпау үшін сақталған резервтік көшірме. | DB сақтық көшірмесі |
| Database Migration | Дерекқор құрылымын жаңа нұсқаға өзгерту. | Жаңа өріс қосу |
| Incident | Жүйе жұмысына әсер еткен нақты ақау. | Релизден кейін 5xx қателері |
| Release Notes | Жаңа нұсқада не өзгергенін түсіндіретін қысқа жазба. | R1: іздеу және сүзгі |
| DORA | Жеткізу өнімділігін өлшейтін инженерлік көрсеткіштер тобы. | Deploy жиілігі, lead time және т.б. |

## 6. Қазіргі дайындық және қалған практикалық жұмыс

| Бөлім | Қазір | Келесі әрекет |
|---|---|---|
| Branch/PR review policy | Дайын құжат | GitHub repository URL және admin access тексеру |
| Ruleset/Branch protection | VERIFIED (GitHub API, 03.12.2026, Абыл) | `main`-де «Protect main — owner merges pull requests» ruleset-і белсенді: PR міндетті, кемінде 1 approval, тармақты жоюға және force-push жасауға тыйым. Settings бетінің screenshot-ын қосу қалды |
| Required CI checks | DONE (03.12.2026, Абыл) | Міндетті check-тер: `Backend checks`, `Frontend checks` (`.github/workflows/ci.yml`). Қосымша, міндетті емес: `browser` (E2E), `python-dependencies`, `frontend-dependencies`, `backend-image` (security). Дәлел төменде |
| Release Plan/Go-No-Go | Дайын құжат | Релиз күндерін командамен бекіту |
| Rollback checklist | Дайын құжат | Demo/staging-те қауіпсіз rehearsal, evidence жазу |

### Required CI checks: дәлел (03.12.2026)

GitHub API арқылы алынды: `GET /repos/nurbo1-create/tabyl/rulesets/{id}` және `GET /commits/{sha}/check-runs`.

| Тексеру | Нақты мәні |
|---|---|
| Ruleset | «Protect main — owner merges pull requests», `enforcement: active`, мақсаты `refs/heads/main` |
| Ережелер | `deletion`, `non_fast_forward`, `update`, `pull_request` (`required_approving_review_count: 1`), `required_status_checks` |
| Міндетті status checks | `Backend checks`, `Frontend checks` |
| `main` соңғы коммиті `5bbe2db`, барлық check `success` | [Backend checks](https://github.com/nurbo1-create/tabyl/actions/runs/47123428958/job/144313237109), [Frontend checks](https://github.com/nurbo1-create/tabyl/actions/runs/47123428958/job/144313237856), [browser](https://github.com/nurbo1-create/tabyl/actions/runs/47123428966/job/144313237003), [backend-image](https://github.com/nurbo1-create/tabyl/actions/runs/47123428916/job/144313237668), [python-dependencies](https://github.com/nurbo1-create/tabyl/actions/runs/47123428916/job/144313237631), [frontend-dependencies](https://github.com/nurbo1-create/tabyl/actions/runs/47123428916/job/144313237157) |
| Алдыңғы коммиттер `5e2ce10`, `ab2dea3` | алты check те `success` |

`Backend checks` ішінде `ruff check`, `ruff format --check` және `pytest` (API тесттері memory және SQLite-та), `Frontend checks` ішінде `npm test` және `npm run build` іске қосылады.

