"""ЗЖ 12: Ollama арқылы екі тәсілді өлшеу.

Мысалсыз промпт (zero-shot) және мысалдары бар промпт (few-shot).

Талап: жергілікті Ollama (http://localhost:11434) және модель, мысалы `ollama pull qwen2.5:3b`.
Іске қосу: python evals/run_llm.py --model qwen2.5:3b
Параметрлер: temperature 0, seed 42. Шикі жауаптар мен токен саны (модельдің өз токенизаторы,
`prompt_eval_count`) evals/results/llm_<mode>_raw.jsonl файлына, метрикалар
llm_<mode>.md файлына жазылады.
Few-shot мысалдары жиынның өзінен алынбайды (деректердің ағуы болмас үшін).
"""

import argparse
import datetime as dt
import json
import urllib.request
from pathlib import Path

from run_baseline import LABELS, accuracy, prf

HERE = Path(__file__).resolve().parent
OLLAMA = "http://localhost:11434/api/generate"

ZERO = (
    "Сен Tabyl сервисінде жоғалған/табылған зат туралы хабарландыруға санат ұсынасың.\n"
    "Санаттар: DOCUMENTS, ELECTRONICS, KEYS, PETS, CLOTHING, ACCESSORIES, OTHER.\n"
    "Мәтін қазақша, орысша немесе аралас болуы мүмкін. Тек бір сөзбен жауап бер: санат атауы.\n"
    "Сенімді болмасаң, UNSURE деп жаз.\n\nМәтін: {text}\nСанат:"
)
FEW = ZERO.replace(
    "\n\nМәтін: {text}",
    "\n\nМысалдар:\n"
    "Мәтін: Жүргізуші куәлігі табылды → DOCUMENTS\n"
    "Мәтін: Потерял смарт-часы → ACCESSORIES\n"
    "Мәтін: Ит жоғалды, қоңыр → PETS\n"
    "Мәтін: Найдена шапка вязаная → CLOTHING\n"
    "Мәтін: Қалам қалып қойды → OTHER\n"
    "\nМәтін: {text}",
)


def ask(model: str, prompt: str) -> dict:
    body = {
        "model": model,
        "prompt": prompt,
        "stream": False,
        "options": {"temperature": 0, "seed": 42},
    }
    req = urllib.request.Request(
        OLLAMA, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        return json.load(resp)


def normalize(answer: str) -> str:
    word = answer.strip().split()[0].strip(".,:;").upper() if answer.strip() else ""
    return word if word in LABELS else "UNSURE"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default="qwen2.5:3b")
    args = parser.parse_args()
    data = [
        json.loads(s) for s in (HERE / "dataset.jsonl").read_text(encoding="utf-8").splitlines()
    ]
    out = HERE / "results"
    out.mkdir(exist_ok=True)
    started = dt.datetime.now().isoformat(timespec="seconds")
    for mode, template in (("zero_shot", ZERO), ("few_shot", FEW)):
        rows, tokens = [], 0
        with (out / f"llm_{mode}_raw.jsonl").open("w", encoding="utf-8") as raw:
            for ex in data:
                resp = ask(args.model, template.format(text=ex["text"]))
                tokens += resp.get("prompt_eval_count", 0) + resp.get("eval_count", 0)
                rec = {"id": ex["id"], "label": ex["label"], "raw": resp.get("response", "")}
                rec["pred"] = normalize(rec["raw"])
                raw.write(json.dumps(rec, ensure_ascii=False) + "\n")
                rows.append({**ex, "pred": rec["pred"]})
        true = [r["label"] for r in rows]
        pred = [r["pred"] for r in rows]
        per = {lab: prf(true, pred, lab) for lab in LABELS}
        lines = [
            f"# {args.model}, {mode}",
            "",
            f"Іске қосылды: {started}; temperature 0, seed 42; {len(rows)} мысал.",
            f"Орташа токен саны бір сұрауға: {tokens / len(rows):.1f} (модель токенизаторы).",
            "",
            f"- Accuracy: {accuracy(rows)}",
            f"- Macro-F1: {sum(f for *_, f in per.values()) / len(LABELS):.3f}",
            f"- Күрделі мысалдар: {accuracy([r for r in rows if r['difficulty'] == 'hard'])}",
            "",
            "| Санат | P | R | F1 |",
            "|---|---|---|---|",
        ]
        lines += [f"| {lab} | {p:.2f} | {r:.2f} | {f:.2f} |" for lab, (p, r, f) in per.items()]
        (out / f"llm_{mode}.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
        print("\n".join(lines[:8]))


if __name__ == "__main__":
    main()
