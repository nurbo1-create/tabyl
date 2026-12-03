"""ЗЖ 12: ЖИ-сіз базалық шешім — кілт сөз ережелері бойынша санат ұсыну.

Ережелер `backend/app/db/demo_data.py` ішіндегі заттар сөздігінен (қазақша және орысша
түбірлер) және үш айқын синонимнен (паспорт, смартфон, собака) алынды.
Сәйкестік табылмаса, жауап — UNSURE
(өріс бос қалады). Нәтижелер: evals/results/baseline.md және baseline_predictions.jsonl.

Іске қосу: python evals/run_baseline.py
"""

import json
import re
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
LABELS = ["DOCUMENTS", "ELECTRONICS", "KEYS", "PETS", "CLOTHING", "ACCESSORIES", "OTHER"]

# Санат: түбірлер (сөз осы түбірден басталса, сәйкес келеді). Тізім реті — тең ұпайдағы басымдық.
RULES = {
    "DOCUMENTS": ["билет", "куәлі", "кітапша", "удостоверен", "зачётн", "зачетн", "паспорт"],
    "ELECTRONICS": ["телефон", "смартфон", "құлаққап", "наушник", "ноутбук", "павербанк"],
    "KEYS": ["кілт", "ключ"],
    "PETS": ["мысық", "күшік", "кошк", "щен", "собак"],
    "CLOTHING": ["куртк", "шарф", "қолғап", "перчатк"],
    "ACCESSORIES": ["рюкзак", "әмиян", "кошел", "сағат", "часы", "көзілдірік", "очки"],
    "OTHER": ["қолшатыр", "зонт", "велосипед", "кітап", "книг"],
}


def predict(text: str) -> tuple[str, dict[str, int]]:
    tokens = re.findall(r"\w+", text.lower())
    scores = {
        label: sum(1 for stem in stems for tok in tokens if tok.startswith(stem))
        for label, stems in RULES.items()
    }
    best = max(scores.values())
    if best == 0:
        return "UNSURE", scores
    return next(label for label in LABELS if scores[label] == best), scores


def prf(true: list[str], pred: list[str], label: str) -> tuple[float, float, float]:
    tp = sum(1 for t, p in zip(true, pred, strict=True) if t == label and p == label)
    fp = sum(1 for t, p in zip(true, pred, strict=True) if t != label and p == label)
    fn = sum(1 for t, p in zip(true, pred, strict=True) if t == label and p != label)
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    return precision, recall, f1


def accuracy(rows: list[dict]) -> str:
    if not rows:
        return "—"
    ok = sum(1 for r in rows if r["pred"] == r["label"])
    return f"{ok}/{len(rows)} ({ok / len(rows):.1%})"


def main() -> None:
    data = [
        json.loads(s) for s in (HERE / "dataset.jsonl").read_text(encoding="utf-8").splitlines()
    ]
    for row in data:
        row["pred"], row["scores"] = predict(row["text"])
    true = [r["label"] for r in data]
    pred = [r["pred"] for r in data]
    per_class = {label: prf(true, pred, label) for label in LABELS}
    macro_f1 = sum(f for _, _, f in per_class.values()) / len(LABELS)
    answered = [r for r in data if r["pred"] != "UNSURE"]

    out = HERE / "results"
    out.mkdir(exist_ok=True)
    with (out / "baseline_predictions.jsonl").open("w", encoding="utf-8") as f:
        for r in data:
            keep = {k: r[k] for k in ("id", "label", "pred", "scores")}
            f.write(json.dumps(keep, ensure_ascii=False) + "\n")

    lines = [
        "# Базалық шешім (ЖИ-сіз) нәтижесі",
        "",
        "Скрипт: `python evals/run_baseline.py`. Деректер: `evals/dataset.jsonl` "
        f"({len(data)} мысал). Детерминирленген: кездейсоқтық жоқ.",
        "",
        "| Метрика | Мән |",
        "|---|---|",
        f"| Accuracy (барлығы) | {accuracy(data)} |",
        f"| Macro-F1 ({len(LABELS)} санат) | {macro_f1:.3f} |",
        f"| Жауап берілгені (UNSURE емес) | {len(answered)}/{len(data)} |",
        f"| Жауап берілгендердің accuracy-і | {accuracy(answered)} |",
        f"| Жеңіл мысалдар | {accuracy([r for r in data if r['difficulty'] == 'easy'])} |",
        f"| Күрделі мысалдар | {accuracy([r for r in data if r['difficulty'] == 'hard'])} |",
    ]
    for lang in ("kk", "ru", "mix"):
        lines.append(f"| Тіл: {lang} | {accuracy([r for r in data if r['lang'] == lang])} |")
    lines += ["", "| Санат | Precision | Recall | F1 |", "|---|---|---|---|"]
    for label, (p, r, f) in per_class.items():
        lines.append(f"| {label} | {p:.2f} | {r:.2f} | {f:.2f} |")
    lines += ["", "## Қателер", "", "| id | Мәтін | Эталон | Болжам |", "|---|---|---|---|"]
    for r in data:
        if r["pred"] != r["label"]:
            lines.append(f"| {r['id']} | {r['text']} | {r['label']} | {r['pred']} |")
    lines += ["", f"Болжамдар бөлінуі: {dict(Counter(pred))}", ""]
    (out / "baseline.md").write_text("\n".join(lines), encoding="utf-8")
    print("\n".join(lines[4:14]))


if __name__ == "__main__":
    main()
