"""Ағын метрикалары Tabyl-дың нақты GitHub тарихынан (ЗЖ 9).

Не саналады:
- PR циклінің уақыты: PR ашылғаннан `main`-ге біріктірілгенге дейін (орташа, медиана, p85).
- Issue циклінің уақыты: issue ашылғаннан жабылғанға дейін.
- Күн сайынғы throughput (біріктірілген PR) және күн соңындағы WIP (ашық PR).
- Литтл заңымен тексеру: орташа WIP ≈ throughput × орташа цикл уақыты.

Іске қосу:
    python scripts/flow_metrics.py --csv data/flow_prs.csv > docs/process/flow-metrics.md
"""

from __future__ import annotations

import argparse
import csv
import statistics
import sys
from collections import Counter
from datetime import UTC, datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from gh_data import REPO, get_all, merged_prs, percentile, ts  # noqa: E402


def hours(delta: timedelta) -> float:
    return delta.total_seconds() / 3600


def summary(values: list[float]) -> str:
    return (
        f"{len(values)} | {statistics.mean(values):.1f} | {statistics.median(values):.1f} "
        f"| {percentile(values, 85):.1f} | {max(values):.1f}"
    )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--csv", help="PR деректерін осы CSV файлына жазу")
    args = parser.parse_args()

    prs = merged_prs()
    pr_rows = [
        {
            "number": p["number"],
            "author": p["user"]["login"],
            "created_at": ts(p["created_at"]),
            "merged_at": ts(p["merged_at"]),
            "cycle_h": hours(ts(p["merged_at"]) - ts(p["created_at"])),
            "title": p["title"],
        }
        for p in prs
    ]
    issues = [
        i
        for i in get_all(f"/repos/{REPO}/issues?state=all")
        if "pull_request" not in i
        and i.get("closed_at")
        # ЗЖ 4 тарихтары трекерге 03.12 кейін енгізіліп, бірден жабылды: цикл емес
        and not any(lb["name"] == "user-story" for lb in i["labels"])
    ]
    issue_cycles = [hours(ts(i["closed_at"]) - ts(i["created_at"])) for i in issues]

    if args.csv:
        with open(args.csv, "w", newline="", encoding="utf-8") as fh:
            writer = csv.writer(fh)
            writer.writerow(["number", "author", "created_at", "merged_at", "cycle_h", "title"])
            for r in pr_rows:
                writer.writerow(
                    [
                        r["number"],
                        r["author"],
                        f"{r['created_at']:%Y-%m-%dT%H:%M:%SZ}",
                        f"{r['merged_at']:%Y-%m-%dT%H:%M:%SZ}",
                        f"{r['cycle_h']:.2f}",
                        r["title"],
                    ]
                )

    days = Counter(f"{r['merged_at']:%Y-%m-%d}" for r in pr_rows)
    wip = {}
    for day in sorted(days):
        end = datetime.fromisoformat(day).replace(tzinfo=UTC) + timedelta(days=1)
        wip[day] = sum(1 for r in pr_rows if r["created_at"] < end <= r["merged_at"])

    cycles = [r["cycle_h"] for r in pr_rows]
    active_days = len(days)
    throughput = len(pr_rows) / active_days
    avg_wip = statistics.mean(wip.values())
    littles = throughput * statistics.mean(cycles) / 24

    now = datetime.now(UTC).strftime("%Y-%m-%d %H:%M UTC")
    print("# Ағын метрикалары: Tabyl (ЗЖ 9)\n")
    print(f"Есептелді: {now}, `python scripts/flow_metrics.py`. Дерек: `{REPO}` GitHub API.")
    print("PR бойынша шикі дерек: [data/flow_prs.csv](../../data/flow_prs.csv).\n")
    print("## Цикл уақыты, сағат\n")
    print("| Нысан | Саны | Орташа | Медиана | p85 | Ең ұзағы |")
    print("|---|---|---|---|---|---|")
    print(f"| PR: ашылды → `main` | {summary(cycles)} |")
    if issue_cycles:
        print(f"| Issue: ашылды → жабылды | {summary(issue_cycles)} |")
    print("\n## Күн бойынша\n")
    print("| Күн (UTC) | Біріктірілген PR | Күн соңындағы WIP (ашық PR) |")
    print("|---|---|---|")
    for day in sorted(days):
        print(f"| {day} | {days[day]} | {wip[day]} |")
    print("\nWIP тек кейін `main`-ге біріктірілген PR-ларды санайды; әлі ашық PR-лар кірмейді.")
    print("\n## Литтл заңымен тексеру\n")
    print(
        f"Throughput {throughput:.1f} PR/күн × орташа цикл {statistics.mean(cycles) / 24:.2f} күн "
        f"= {littles:.1f}. Өлшенген орташа WIP: {avg_wip:.1f}."
    )
    print(
        "Айырма үлкен болса, ағын тұрақты емес: жұмыс бір күнге шоғырланған немесе ұзақ PR-лар бар."
    )
    authors = Counter(r["author"] for r in pr_rows)
    print("\n## Автор бойынша біріктірілген PR\n")
    print("| Автор | PR |")
    print("|---|---|")
    for author, count in authors.most_common():
        print(f"| `{author}` | {count} |")


if __name__ == "__main__":
    main()
