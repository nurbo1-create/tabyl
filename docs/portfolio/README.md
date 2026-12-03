# Tabyl: PM-портфолио (ЗЖ 15)

«АТ-жобаларды басқару» курсы, 2026. Жоба: Tabyl — ЕНУ-дегі жоғалған және табылған заттарды іздеу веб-қосымшасы.
PM: Нурпейсов Нурбол. Команда: Абыл (backend), Нурбек (дерекқор, QA), Амир (DevOps).

> Портфолио индексін Claude (ЖИ-ассистент) Нурболдың тапсырмасымен 03.12.2026 жинады. Әр жол репозиторийдегі
> нақты файлға апарады; жоқ нәрсе «жоқ» деп жазылған.

## 5 минутта не қарау керек

1. **Жұмыс істейтін өнім:** [демо және қабылдау](../demo.md) — 9 скриншот, UAT 8/8 PASS ([хаттама](../qa/uat-protocol.md)).
2. **Көлемді саналы түрде қысқарту:** [CR-001](../change-requests/CR-001-mvp-scope.md) — бас тартудан кейін 1 күнде не қосылды, не шегерілді және неге.
3. **Сандармен шешім:** [ADR-0002](../adr/0002-ai-category-suggestion.md) + [evals/](../../evals/README.md) — ЖИ функциясынан бас тарту,
   ЖИ-сіз базалық шешім өлшенді (macro-F1 0,812).
4. **Нақты метрикалар:** [дашборд](dashboard.md) — вехалар, бюджет, тәуекелдер, ағын, DORA GitHub деректерінен.
5. **Прогноз және факт, сабақтар:** [lz15-forecast-fact-lessons.md](lz15-forecast-fact-lessons.md).

## Итоговое портфолио: 15 позиция (курс жоспары бойынша)

| # | Позиция | Артефакт | Жағдайы |
|---|---|---|---|
| 1 | Устав и бизнес-кейс с моделью TCO/ROI | [lz03-business-case-charter.md](../plan/lz03-business-case-charter.md), [finmodel.ods](../finmodel.ods) | Бар; сандар — белгіленген жорамалдар |
| 2 | ADR-лог (≥ 3 решений) | [ADR-0001](../adr/0001-delivery-model-hybrid.md), [ADR-0002](../adr/0002-ai-category-suggestion.md), [ADR-0003](../adr/0003-sqlite-instead-of-postgresql.md) | Бар, 3 шешім |
| 3 | Матрица стейкхолдеров и план коммуникаций | [lz04](../requirements/lz04-stakeholders-story-map-backlog.md) (1–2-бөлімдер) | Бар; сұхбаттар өткізілмеген |
| 4 | Story map, бэклог в трекере, НФТ | [story-map.png](../requirements/story-map.png), [user story issues](https://github.com/nurbo1-create/tabyl/issues?q=label%3Auser-story), [ТЗ §6](../requirements/tz-v1.md) | Бар |
| 5 | WBS, план релизов, карта зависимостей, RACI | [lz05](../plan/lz05-wbs-releases-raci-capacity.md), [dependencies.md](../plan/dependencies.md) | Бар |
| 6 | Монте-Карло, notebook | [lz06_monte_carlo.ipynb](../../notebooks/lz06_monte_carlo.ipynb), [lz06](../estimation/lz06-throughput-backlog.md) | Бар; кіріс — бөтен репозиторийдің throughput-ы |
| 7 | RAID-лог, модель угроз, чек-лист соответствия | [lz07](../security/lz07-raid-delivery-risks.md), [STRIDE](../requirements/tz-v1.md#74-stride-бойынша-қатерлер-және-шаралар), [trivy-follow-up.md](../security/trivy-follow-up.md) | Бар |
| 8 | SoW, SLA/SLO, бюджет и юнит-экономика | [SoW](../contract/lz08-sow.md), [slo-sla.md](../contract/slo-sla.md), [budget-12m.ods](../contract/budget-12m.ods), [hosting-comparison.md](../contract/hosting-comparison.md) | Бар; SLO прод-та өлшенбеген |
| 9 | Отчёт по метрикам потока за 2 спринта, протоколы ретро | [flow-metrics.md](../process/flow-metrics.md), [lz09](../process/lz09-workflow-wip-dod.md) | **Ішінара:** екі спринт пен ретро өткізілмеген, метрика 3 күндік тарихтан |
| 10 | CI/CD-пайплайн и дашборд DORA | [ci.yml](../../.github/workflows/ci.yml), [dora-report.md](../ops/dora-report.md), [lz10](../ops/lz10-branch-protection-release-rollback.md) | Бар |
| 11 | План тестирования, UAT, postmortem, runbook | [lz11](../qa/lz11-test-strategy-quality-gates.md), [uat-protocol.md](../qa/uat-protocol.md), [postmortem-ci-29.md](../qa/postmortem-ci-29.md), [backup-restore.md](../ops/backup-restore.md) | Бар; «бэкенд жауап бермейді» runbook-ы PR #51-де, әлі біріктірілмеген |
| 12 | Карточка ИИ-функции, eval-набор, расчёт стоимости инференса | [evals/README.md](../../evals/README.md), [dataset.jsonl](../../evals/dataset.jsonl), [baseline](../../evals/results/baseline.md) | Бар; ЖИ прогоны жоқ, эталондарды адам тексермеген |
| 13 | Автоматизация PM-процесса + журнал верификации | [weekly_status.py](../../scripts/weekly_status.py), [есеп](../pm-assistant/reports/status_2026-W49.md), [журнал](../pm-assistant/verification-log.md), [нұсқаулық](../pm-assistant/team-guide.md) | Бар; модельмен прогон жоқ |
| 14 | Таблица WSJF, дашборд руководителя, статус-отчёт | [wsjf.ods](wsjf.ods), [dashboard.md](dashboard.md), [lz14](lz14-wsjf-status-change.md) | Бар; рөлдік ойын өткізілмеген |
| 15 | Документ извлечённых уроков и презентация защиты | [lz15-forecast-fact-lessons.md](lz15-forecast-fact-lessons.md) (сабақтар, прогноз/факт, қорғау жоспары мен слайдтар мазмұны) | Бар; финалдық ретроспектива командамен өткізілмеген |

Қосымша: [ЗЖ 1 — еңбек нарығы және жоба карточкасы](lz01-labor-market-failed-project.md), [апталар картасы](../weeks.md),
[вики «Тапсыру журналы»](https://github.com/nurbo1-create/tabyl/wiki/Тапсыру-журналы).
