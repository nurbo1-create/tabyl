"""Tabyl жоба дашборды (ЗЖ 14): алты панель, нақты деректерден.

Спонсорға: вехалар, бюджет жоспар/факт, басты тәуекелдер, тәуелділіктер.
Командаға: ағын метрикалары, DORA.
Деректер: GitHub REST (milestones, PR, issue, CI), `docs/plan/dependencies.md`.
Бюджет жоспары ЗЖ 3/5/8 құжаттарынан тұрақты ретінде алынған (төменде дереккөзімен).

Іске қосу:
    python scripts/dashboard.py > docs/portfolio/dashboard.md
Тек стандартты кітапхана және `scripts/gh_data.py`.
"""

from __future__ import annotations

import re
import statistics
import sys
from datetime import UTC, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from dora import first_commit_time, restore_times  # noqa: E402
from gh_data import REPO, get_all, merged_prs, percentile, ts  # noqa: E402

# Бюджет жоспары (дереккөздері):
PLAN_HOURS = 223  # ЗЖ 5, capacity: жоспарлы еңбек
PLAN_DEV_KZT = 780_500  # ЗЖ 3: 223 сағ × 3 500 ₸ (жорамал)
RESERVE_HOURS = 74  # ЗЖ 5: резерв
OPS_YEAR_KZT = 233_379  # ЗЖ 8: docs/contract/budget-12m.ods
OPS_SPENT_KZT = 0  # орналастыру жоқ, демо ноутбукта (hosting-comparison.md, C нұсқасы)


def fmt(n: int) -> str:
    return f"{n:,}".replace(",", " ")


def h(delta) -> float:
    return delta.total_seconds() / 3600


def labels(x: dict) -> set[str]:
    return {lb["name"] for lb in x.get("labels", [])}


def panel_milestones() -> list[str]:
    rows = ["| Веха | Жабылған / барлығы | Прогресс |", "|---|---|---|"]
    for m in sorted(get_all(f"/repos/{REPO}/milestones?state=all"), key=lambda m: m["number"]):
        total = m["open_issues"] + m["closed_issues"]
        pct = m["closed_issues"] / total if total else 0
        bar = "█" * round(pct * 10) + "░" * (10 - round(pct * 10))
        rows.append(f"| {m['title']} | {m['closed_issues']} / {total} | {bar} {pct:.0%} |")
    return rows


def panel_budget() -> list[str]:
    return [
        "| Бап | Жоспар | Факт | Ескерту |",
        "|---|---|---|---|",
        f"| Әзірлеу еңбегі | {PLAN_HOURS} сағ ({fmt(PLAN_DEV_KZT)} ₸) | өлшенбеген | "
        "Уақыт есебі жүргізілмеген; ақша төленбейді (оқу жобасы) |",
        f"| Тәуекел резерві | {RESERVE_HOURS} сағ | өлшенбеген | "
        "ЗЖ 7 EMV: 126 сағ — резервтен көп |",
        f"| Эксплуатация, 12 ай | {fmt(OPS_YEAR_KZT)} ₸ | {fmt(OPS_SPENT_KZT)} ₸ | "
        "Орналастыру жоқ, шығын басталмаған |",
    ]


def panel_risks(issues: list[dict]) -> list[str]:
    risky = [i for i in issues if "risk" in labels(i)]
    rows = ["| Issue | Тәуекел | Жауапты | Веха |", "|---|---|---|---|"]
    for i in risky:
        who = ", ".join(a["login"] for a in i.get("assignees", [])) or "—"
        ms = (i.get("milestone") or {}).get("title", "—")
        rows.append(f"| #{i['number']} | {i['title']} | {who} | {ms} |")
    return rows if risky else ["Ашық тәуекел жоқ."]


def panel_dependencies() -> list[str]:
    text = (ROOT / "docs/plan/dependencies.md").read_text(encoding="utf-8")
    rows = ["| Тәуелділік | Жауапты | Нақты нәтиже |", "|---|---|---|"]
    for line in text.splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) == 6 and re.fullmatch(r"\d+", cells[0]):
            rows.append(f"| {cells[1]} | {cells[2]} | {cells[5]} |")
    return rows


def panel_flow(prs: list[dict], issues: list[dict], open_prs: list[dict]) -> list[str]:
    cycle = [h(ts(p["merged_at"]) - ts(p["created_at"])) for p in prs]
    days = {ts(p["merged_at"]).date() for p in prs}
    wip = len(open_prs) + len([i for i in issues if "user-story" not in labels(i)])
    return [
        "| Метрика | Мән |",
        "|---|---|",
        f"| `main`-ге біріктірілген PR | {len(prs)} ({len(days)} белсенді күнде) |",
        f"| Өткізу қабілеті | {len(prs) / len(days):.1f} PR / белсенді күн |",
        f"| PR циклінің уақыты: медиана / p85 | {statistics.median(cycle):.1f} / "
        f"{percentile(cycle, 85):.1f} сағ |",
        f"| Қазір жұмыста (ашық PR + ашық issue, user story-сыз) | {wip} |",
    ]


def panel_dora(prs: list[dict]) -> list[str]:
    lead = [h(ts(p["merged_at"]) - first_commit_time(p["number"])) for p in prs]
    days = (ts(prs[-1]["merged_at"]) - ts(prs[0]["merged_at"])).days + 1
    episodes, runs = restore_times()
    restore = [h(b - a) for a, b in episodes]
    return [
        "| Метрика | Мән |",
        "|---|---|",
        f"| Deployment frequency (`main`-ге біріктіру) | {len(prs) / days:.1f} / күн, "
        f"{days} күнде |",
        f"| Lead time: медиана / p85 | {statistics.median(lead):.1f} / "
        f"{percentile(lead, 85):.1f} сағ |",
        "| Change failure rate | [dora-report.md](../ops/dora-report.md) (эвристика, баяу есеп) |",
        f"| `main`-дегі CI: прогон / қызыл эпизод | {runs} / {len(episodes)}"
        + (
            f", қалпына келтіру медианасы {statistics.median(restore):.1f} сағ |"
            if restore
            else " |"
        ),
    ]


def main() -> None:
    prs = merged_prs()
    issues = [i for i in get_all(f"/repos/{REPO}/issues?state=open") if "pull_request" not in i]
    open_prs = get_all(f"/repos/{REPO}/pulls?state=open")
    now = datetime.now(UTC).strftime("%Y-%m-%d %H:%M UTC")
    out = [
        "# Tabyl: жоба дашборды",
        "",
        f"Құрылды: {now}, `python scripts/dashboard.py`. Барлық сандар — GitHub деректерінен "
        "және ЗЖ 3/5/8 жоспарынан; қолмен енгізілген факт жоқ.",
        "",
        "## Спонсорға",
        "",
        "### 1. Вехалар",
        "",
        *panel_milestones(),
        "",
        "### 2. Бюджет: жоспар және факт",
        "",
        *panel_budget(),
        "",
        "### 3. Басты тәуекелдер (ашық, `risk` белгісі)",
        "",
        *panel_risks(issues),
        "",
        "### 4. Тәуелділіктер",
        "",
        *panel_dependencies(),
        "",
        "## Командаға",
        "",
        "### 5. Ағын",
        "",
        *panel_flow(prs, issues, open_prs),
        "",
        "### 6. DORA",
        "",
        *panel_dora(prs),
        "",
    ]
    print("\n".join(out))


if __name__ == "__main__":
    main()
