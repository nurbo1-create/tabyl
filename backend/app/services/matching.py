"""Smart Matching (Lab 5 WBS 1.5, SoW D-02, UAT-06): rule-based, no AI.

A LOST listing is compared with FOUND ones (and vice versa). Each matching
signal adds points; the total is 0-100. The weights come from WBS 1.5.1-1.5.2:

    category 40 + colour 20 + city 15 + dates within 7 days 15 + shared title word 10

Matching is only a suggestion: people decide whether it is really their item
(SoW 3.2, "Matching — тек ұсыныс").
"""

import re
from dataclasses import dataclass

from app.schemas.listings import MatchReason
from app.services.storage import ListingRecord

WEIGHTS: dict[MatchReason, int] = {
    MatchReason.CATEGORY: 40,
    MatchReason.COLOR: 20,
    MatchReason.CITY: 15,
    MatchReason.DATE: 15,
    MatchReason.WORDS: 10,
}
MAX_DAYS_APART = 7
MIN_SCORE = 50  # below this a pair is not shown
MAX_RESULTS = 5

_WORD = re.compile(r"\w+", re.UNICODE)
# Short or very common words would match almost everything.
_STOP_WORDS = {
    "найден",
    "найдена",
    "найдено",
    "потерян",
    "потеряна",
    "потеряно",
    "потерял",
    "потеряла",
    "табылды",
    "жоғалды",
    "жоғалттым",
    "таптым",
    "қасында",
    "возле",
    "около",
    "рядом",
}


@dataclass(frozen=True)
class Match:
    listing: ListingRecord
    score: int
    reasons: list[MatchReason]


def _title_words(text: str) -> set[str]:
    return {
        word
        for word in (w.casefold() for w in _WORD.findall(text))
        if len(word) >= 4 and not word.isdigit() and word not in _STOP_WORDS
    }


def score(a: ListingRecord, b: ListingRecord) -> tuple[int, list[MatchReason]]:
    """Score how likely ``b`` describes the same item as ``a``. Same type scores 0."""
    if a.type == b.type:
        return 0, []
    reasons: list[MatchReason] = []
    if a.category == b.category:
        reasons.append(MatchReason.CATEGORY)
    if a.color is not None and a.color == b.color:
        reasons.append(MatchReason.COLOR)
    if a.city.strip().casefold() == b.city.strip().casefold():
        reasons.append(MatchReason.CITY)
    if a.event_date and b.event_date and abs((a.event_date - b.event_date).days) <= MAX_DAYS_APART:
        reasons.append(MatchReason.DATE)
    if _title_words(a.title) & _title_words(b.title):
        reasons.append(MatchReason.WORDS)
    return sum(WEIGHTS[r] for r in reasons), reasons


def best_matches(listing: ListingRecord, candidates: list[ListingRecord]) -> list[Match]:
    """Top matches for ``listing``: other authors only, score >= MIN_SCORE, best first."""
    found = []
    for candidate in candidates:
        if candidate.id == listing.id or candidate.owner_id == listing.owner_id:
            continue
        points, reasons = score(listing, candidate)
        if points >= MIN_SCORE:
            found.append(Match(candidate, points, reasons))
    found.sort(key=lambda m: (m.score, m.listing.created_at), reverse=True)
    return found[:MAX_RESULTS]
