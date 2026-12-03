"""Апталық статус-есеп: Tabyl-дың GitHub деректерінен (ЗЖ 13, PM-ассистент).

Процесс картасы: docs/pm-assistant/lz13-process-card-savings.md.
- Барлық сандарды Python санайды (модель сан ойлап таппауы үшін).
- Тәуекелді тапсырмалар — ашық ереже: `blocked` белгісі бар немесе 2 күннен көп жаңартылмаған
  ашық issue / PR.
- Қорытынды мәтінді жергілікті модель (Ollama) жазады, егер `OLLAMA_URL` берілсе. Модельге тек
  issue/PR нөмірлері мен атаулары кетеді: логиндер, email, токендер жіберілмейді. Ollama жоқ болса,
  мәтін шаблоннан құралады және есепте солай жазылады.
- Есепті PM тексереді және өзі жібереді.

Іске қосу:
    python scripts/weekly_status.py --out docs/pm-assistant/reports
    OLLAMA_URL=http://localhost:11434 OLLAMA_MODEL=qwen2.5:7b python scripts/weekly_status.py
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.request
from datetime import UTC, datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from gh_data import REPO, get_all, ts  # noqa: E402

STALE_DAYS = 2.0


def ollama_summary(facts: str) -> str | None:
    url = os.environ.get("OLLAMA_URL")
    if not url:
        return None
    prompt = (
        "Сен жоба менеджерінің көмекшісісің. Төмендегі фактілер бойынша қазақ тілінде 3 сөйлем "
        "жаз: аптаның қорытындысы, басты тәуекел, келесі аптаның фокусы. Жаңа сан ойлап таппа.\n\n"
        + facts
    )
    body = json.dumps(
        {
            "model": os.environ.get("OLLAMA_MODEL", "qwen2.5:7b"),
            "prompt": prompt,
            "stream": False,
            "options": {"temperature": 0.2, "seed": 42},
        }
    ).encode()
    req = urllib.request.Request(
        url.rstrip("/") + "/api/generate", data=body, headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        return json.load(resp)["response"].strip()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", help="Есепті осы бумаға `status_<ISO апта>.md` етіп жазу")
    parser.add_argument("--days", type=int, default=7, help="Кезең, күн")
    args = parser.parse_args()

    now = datetime.now(UTC)
    since = now - timedelta(days=args.days)
    items = get_all(f"/repos/{REPO}/issues?state=all&sort=updated&direction=desc")
    pulls = get_all(f"/repos/{REPO}/pulls?state=all&sort=updated&direction=desc")
    merged = [
        p
        for p in pulls
        if p.get("merged_at") and p["base"]["ref"] == "main" and ts(p["merged_at"]) >= since
    ]
    open_prs = [p for p in pulls if p["state"] == "open"]
    all_issues = [i for i in items if "pull_request" not in i]
    # ЗЖ 4 тарихтары (user-story) жұмыс емес, бэклог: бөлек саналады
    stories = [i for i in all_issues if any(lb["name"] == "user-story" for lb in i["labels"])]
    issues = [i for i in all_issues if i not in stories]
    closed = [i for i in issues if i.get("closed_at") and ts(i["closed_at"]) >= since]
    opened = [i for i in issues if ts(i["created_at"]) >= since]
    open_issues = [i for i in issues if i["state"] == "open"]

    def labels(x: dict) -> set[str]:
        return {lb["name"] for lb in x.get("labels", [])}

    risky = [
        x
        for x in open_issues + open_prs
        if "blocked" in labels(x) or now - ts(x["updated_at"]) > timedelta(days=STALE_DAYS)
    ]
    week = now.strftime("%G-W%V")

    facts = "\n".join(
        [
            f"Кезең: {since:%Y-%m-%d} – {now:%Y-%m-%d}",
            f"main-ге біріктірілген PR: {len(merged)}",
            f"Жабылған issue: {len(closed)}; ашылған issue: {len(opened)}",
            f"Ашық issue: {len(open_issues)}; ашық PR: {len(open_prs)}",
            "Тәуекелді: " + (", ".join(f"#{x['number']} {x['title']}" for x in risky) or "жоқ"),
        ]
    )
    try:
        summary = ollama_summary(facts)
        source = f"жергілікті модель `{os.environ.get('OLLAMA_MODEL', 'qwen2.5:7b')}` (Ollama)"
    except OSError as exc:
        summary, source = None, f"Ollama қатесі: {exc.__class__.__name__}"
    if summary is None:
        summary = (
            f"Аптада `main`-ге {len(merged)} PR біріктірілді, {len(closed)} issue жабылды. "
            f"Ашық: {len(open_issues)} issue, {len(open_prs)} PR. "
            + (
                f"Назар: {len(risky)} тапсырма {STALE_DAYS:.0f} күннен көп қозғалмаған."
                if risky
                else "Ұзақ тұрып қалған тапсырма жоқ."
            )
        )
        source = source if os.environ.get("OLLAMA_URL") else "шаблон (OLLAMA_URL берілмеген)"

    lines = [
        f"# Tabyl: апталық статус, {week}",
        "",
        f"Құрылды: {now:%Y-%m-%d %H:%M} UTC, `python scripts/weekly_status.py`. "
        f"Кезең: {since:%d.%m}–{now:%d.%m.%Y}. **Жіберер алдында PM тексереді.**",
        "",
        "## Қорытынды",
        "",
        summary,
        "",
        f"_Мәтін көзі: {source}. Сандарды скрипт санады._",
        "",
        "## Көрсеткіштер",
        "",
        "| Көрсеткіш | Мән |",
        "|---|---|",
        f"| `main`-ге біріктірілген PR | {len(merged)} |",
        f"| Жабылған issue | {len(closed)} |",
        f"| Ашылған issue | {len(opened)} |",
        f"| Ашық issue / ашық PR | {len(open_issues)} / {len(open_prs)} |",
        f"| Бэклогтағы user story: барлығы / ашық | {len(stories)} / "
        f"{sum(1 for i in stories if i['state'] == 'open')} |",
        "",
        "## Тәуекелді тапсырмалар",
        "",
        f"Ереже: `blocked` белгісі немесе {STALE_DAYS:.0f} күннен көп жаңартылмаған.",
        "",
    ]
    if risky:
        lines += ["| # | Атауы | Соңғы жаңарту, күн бұрын |", "|---|---|---|"]
        for x in risky:
            age = (now - ts(x["updated_at"])).total_seconds() / 86400
            lines.append(f"| #{x['number']} | {x['title']} | {age:.1f} |")
    else:
        lines.append("Жоқ.")
    lines += ["", "## Аптада біріктірілген PR", ""]
    lines += [f"- #{p['number']} {p['title']}" for p in merged] or ["Жоқ."]
    report = "\n".join(lines) + "\n"

    if args.out:
        out = Path(args.out)
        out.mkdir(parents=True, exist_ok=True)
        (out / f"status_{week}.md").write_text(report, encoding="utf-8")
    print(report)


if __name__ == "__main__":
    main()
