"""GitHub REST деректерін жинау: dora.py және flow_metrics.py ортақ көмекшісі.

Деректер көзі (кезекпен):
1. GITHUB_TOKEN орта айнымалысы бар болса: тікелей REST API (urllib).
2. `gh` CLI орнатылған болса: `gh api`.
3. Әйтпесе токенсіз REST API (сағатына 60 сұрау шегі бар).
Репозиторий ашық, сондықтан токен тек шекті көтеру үшін керек. Токен файлға жазылмайды.
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import urllib.request
from datetime import UTC, datetime

API = "https://api.github.com"
REPO = os.environ.get("TABYL_REPO", "nurbo1-create/tabyl")


def get(path: str):
    """`path` — `/repos/...` түріндегі REST жолы, JSON қайтарады."""
    token = os.environ.get("GITHUB_TOKEN")
    if not token and shutil.which("gh"):
        out = subprocess.run(
            ["gh", "api", path.lstrip("/")], check=True, capture_output=True, text=True
        ).stdout
        return json.loads(out)
    req = urllib.request.Request(API + path, headers={"Accept": "application/vnd.github+json"})
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.load(resp)


def get_all(path: str, key: str | None = None) -> list:
    """Беттерді `per_page=100&page=N` арқылы соңына дейін оқиды."""
    items: list = []
    sep = "&" if "?" in path else "?"
    page = 1
    while True:
        data = get(f"{path}{sep}per_page=100&page={page}")
        batch = data[key] if key else data
        items.extend(batch)
        if len(batch) < 100:
            return items
        page += 1


def ts(value: str | None) -> datetime | None:
    if not value:
        return None
    return datetime.fromisoformat(value.replace("Z", "+00:00")).astimezone(UTC)


def merged_prs() -> list[dict]:
    """`main`-ге біріктірілген PR-лар, біріктіру уақыты бойынша."""
    prs = get_all(f"/repos/{REPO}/pulls?state=closed&base=main&sort=created&direction=asc")
    prs = [p for p in prs if p.get("merged_at")]
    return sorted(prs, key=lambda p: p["merged_at"])


def percentile(values: list[float], q: float) -> float:
    """Сызықтық интерполяциямен перцентиль (numpy-сыз, q 0..100)."""
    xs = sorted(values)
    if not xs:
        return float("nan")
    k = (len(xs) - 1) * q / 100
    lo = int(k)
    hi = min(lo + 1, len(xs) - 1)
    return xs[lo] + (xs[hi] - xs[lo]) * (k - lo)
