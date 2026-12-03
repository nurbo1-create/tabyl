"""Tabyl үшін DORA-ның төрт метрикасы, репозиторийдің нақты тарихынан (ЗЖ 10).

Анықтамалар вики «Команда процесі» бетінде (жария деплой жоқ, оқу жобасына бейімделген):
- Deployment frequency: `main`-ге біріктірілген PR саны аптасына,
  оның ішінде басы CI-да жасыл болғандары.
- Lead time for changes: PR-дағы бірінші коммиттен `main`-ге біріктіруге дейін.
- Change failure rate: біріктірілгеннен кейін 24 сағат ішінде сол файлдарды
  өзгерткен `fix`/`revert` PR біріктірілген PR үлесі.
- Time to restore: `main`-дегі CI (ci.yml) қызарғаннан келесі жасыл прогонға дейін.

Іске қосу:
    python scripts/dora.py > docs/ops/dora-report.md
Тек стандартты кітапхана және `scripts/gh_data.py`.
"""

from __future__ import annotations

import statistics
import sys
from collections import Counter
from datetime import UTC, datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from gh_data import REPO, get, get_all, merged_prs, percentile, ts  # noqa: E402

FIX_PREFIXES = ("fix", "revert", "hotfix")


def head_checks_green(sha: str) -> bool | None:
    runs = get(f"/repos/{REPO}/commits/{sha}/check-runs?per_page=100")["check_runs"]
    if not runs:
        return None  # CI әлі болмаған кездегі PR
    return all(r["conclusion"] in ("success", "skipped", "neutral") for r in runs)


def first_commit_time(number: int) -> datetime:
    commits = get_all(f"/repos/{REPO}/pulls/{number}/commits")
    return min(ts(c["commit"]["author"]["date"]) for c in commits)


def files_of(number: int) -> set[str]:
    return {f["filename"] for f in get_all(f"/repos/{REPO}/pulls/{number}/files")}


def restore_times() -> tuple[list[tuple[datetime, datetime]], int]:
    runs = get_all(
        f"/repos/{REPO}/actions/workflows/ci.yml/runs?branch=main&event=push&status=completed",
        key="workflow_runs",
    )
    runs = sorted(runs, key=lambda r: r["created_at"])
    episodes, broken_at = [], None
    for run in runs:
        ok = run["conclusion"] == "success"
        if not ok and broken_at is None:
            broken_at = ts(run["created_at"])
        elif ok and broken_at is not None:
            episodes.append((broken_at, ts(run["updated_at"])))
            broken_at = None
    return episodes, len(runs)


def hours(delta: timedelta) -> float:
    return delta.total_seconds() / 3600


def main() -> None:
    prs = merged_prs()
    rows = []
    for p in prs:
        merged = ts(p["merged_at"])
        rows.append(
            {
                "n": p["number"],
                "title": p["title"],
                "merged": merged,
                "lead_h": hours(merged - first_commit_time(p["number"])),
                "green": head_checks_green(p["head"]["sha"]),
                "files": files_of(p["number"]),
            }
        )

    failed = []
    for i, r in enumerate(rows):
        for later in rows[i + 1 :]:
            if later["merged"] - r["merged"] > timedelta(hours=24):
                break
            if later["title"].lower().startswith(FIX_PREFIXES) and r["files"] & later["files"]:
                failed.append((r["n"], later["n"]))
                break

    weeks = Counter(r["merged"].strftime("%G-W%V") for r in rows)
    weeks_green = Counter(r["merged"].strftime("%G-W%V") for r in rows if r["green"])
    leads = [r["lead_h"] for r in rows]
    restores, main_runs = restore_times()

    now = datetime.now(UTC).strftime("%Y-%m-%d %H:%M UTC")
    print("# DORA метрикалары: Tabyl (ЗЖ 10)\n")
    print(f"Есептелді: {now}, `python scripts/dora.py`. Дерек: `{REPO}` GitHub API.")
    print(
        "Анықтамалар: вики «Команда процесі». Жария деплой жоқ,"
        " сондықтан «деплой» = `main`-ге біріктіру.\n"
    )
    print("## Қорытынды\n")
    print("| Метрика | Мән |")
    print("|---|---|")
    print(
        f"| Deployment frequency | {len(rows)} біріктіру, {len(weeks)} аптада; басы CI-да жасыл: "
        f"{sum(1 for r in rows if r['green'])}, "
        f"CI болмаған: {sum(1 for r in rows if r['green'] is None)} |"
    )
    print(
        f"| Lead time for changes | медиана {statistics.median(leads):.1f} сағ, "
        f"p85 {percentile(leads, 85):.1f} сағ, орташа {statistics.mean(leads):.1f} сағ |"
    )
    cfr = len(failed) / len(rows) * 100 if rows else 0
    print(f"| Change failure rate | {len(failed)} / {len(rows)} = {cfr:.1f} % |")
    if restores:
        rt = [hours(b - a) for a, b in restores]
        print(
            f"| Time to restore | {main_runs} прогон, {len(rt)} жағдай; "
            f"медиана {statistics.median(rt):.1f} сағ, "
            f"ең ұзағы {max(rt):.1f} сағ |"
        )
    else:
        print(
            f"| Time to restore | `main`-дегі {main_runs} CI прогонының "
            "бірде-біреуі қызармаған: жағдай 0 |"
        )

    print("\n## Апта бойынша біріктірулер\n")
    print("| ISO апта | Біріктірілді | Оның ішінде CI жасыл |")
    print("|---|---|---|")
    for week in sorted(weeks):
        print(f"| {week} | {weeks[week]} | {weeks_green[week]} |")

    print("\n## Сәтсіз өзгеріс деп саналғандар\n")
    if failed:
        print("| PR | 24 сағ ішіндегі түзету |")
        print("|---|---|")
        for n, fix in failed:
            print(f"| #{n} | #{fix} |")
    else:
        print("Жоқ.")

    print("\n## PR бойынша дерек\n")
    print("| PR | Біріктірілді (UTC) | Lead time, сағ | CI |")
    print("|---|---|---|---|")
    for r in rows:
        ci = {True: "жасыл", False: "қызыл", None: "жоқ"}[r["green"]]
        print(f"| #{r['n']} | {r['merged']:%Y-%m-%d %H:%M} | {r['lead_h']:.1f} | {ci} |")

    print("\n## Шектеулер\n")
    print("- Деплой жоқ: метрикалар `main`-ге біріктіру бойынша, production деплой бойынша емес.")
    print(
        "- Change failure rate эвристикамен саналады: атауы `fix`/`revert`/`hotfix`-тен "
        "басталатын және "
        "сол файлдарды өзгерткен PR 24 сағ ішінде біріктірілсе."
    )
    print(
        "- Lead time бірінші коммиттің author-уақытынан саналады;"
        " коммит PR-дан бұрын жасалуы мүмкін."
    )


if __name__ == "__main__":
    main()
