import csv
import json
import random
from pathlib import Path

import rules as R
from model import MODEL_PATH, export, prob, train

HERE = Path(__file__).resolve().parent
CUT = 40
RULE_CUT = 10
SEED = 7
EXT_WEIGHT = 0.1
EXT_FILE = HERE / "data" / "external" / "financial-scams.csv"


def load_data():
    rows = []
    for f in sorted((HERE / "data").glob("*.txt")):
        label = 1 if f.name.startswith("scam") else 0
        lang = f.stem.split("_")[1]
        for line in f.read_text(encoding="utf-8").splitlines():
            if line.strip():
                rows.append({"text": line.strip(), "y": label, "lang": lang, "file": f.name})
    return rows


def load_external(path=EXT_FILE):
    if not path.exists():
        return []
    rows, seen = [], set()
    with open(path, encoding="utf-8-sig", newline="") as f:
        for r in csv.DictReader(f):
            text = (r.get("message") or "").strip()
            key = text.lower()
            if not text or key in seen or r.get("label") not in ("scam", "ham"):
                continue
            seen.add(key)
            rows.append({"text": text, "y": 1 if r["label"] == "scam" else 0, "file": path.name})
    return rows


def split_external(rows, test=0.25, seed=SEED):
    rows = rows[:]
    random.Random(seed).shuffle(rows)
    k = round(len(rows) * test)
    return rows[k:], rows[:k]


def fit(ours, ext, rules, weight=EXT_WEIGHT):
    data = ours + ext
    ws = [1.0] * len(ours) + [weight] * len(ext)
    return train([r["text"] for r in data], [r["y"] for r in data], rules, weights=ws)


def split(rows, test=0.25, seed=SEED):
    rnd = random.Random(seed)
    tr, te = [], []
    for name in sorted({r["file"] for r in rows}):
        part = [r for r in rows if r["file"] == name]
        rnd.shuffle(part)
        k = round(len(part) * test)
        te += part[:k]
        tr += part[k:]
    return tr, te


def combined(m, rules, text):
    return round(100 * prob(m, text))


def metrics(ys, preds):
    tp = sum(1 for y, p in zip(ys, preds) if y and p)
    fp = sum(1 for y, p in zip(ys, preds) if not y and p)
    fn = sum(1 for y, p in zip(ys, preds) if y and not p)
    tn = len(ys) - tp - fp - fn
    pr = tp / (tp + fp) if tp + fp else 0.0
    rc = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * pr * rc / (pr + rc) if pr + rc else 0.0
    return {"precision": round(pr, 3), "recall": round(rc, 3), "f1": round(f1, 3), "tp": tp, "fp": fp, "fn": fn, "tn": tn}


def evaluate(m, text_only, rules, rows):
    ys = [r["y"] for r in rows]
    out = {
        "rules_only": metrics(ys, [R.score(r["text"], rules) >= RULE_CUT for r in rows]),
        "text_model_only": metrics(ys, [100 * prob(text_only, r["text"]) >= CUT for r in rows]),
        "combined": metrics(ys, [combined(m, rules, r["text"]) >= CUT for r in rows]),
    }
    for lang in ("ben", "eng"):
        sub = [r for r in rows if r["lang"] == lang]
        out["combined_" + lang] = metrics([r["y"] for r in sub], [combined(m, rules, r["text"]) >= CUT for r in sub])
    return out


def cross_val(rows, rules, k=5, ext=()):
    rnd = random.Random(SEED)
    rows = rows[:]
    rnd.shuffle(rows)
    ys, preds = [], []
    for i in range(k):
        te = rows[i::k]
        tr = [r for j, r in enumerate(rows) if j % k != i]
        m = fit(tr, list(ext), rules)
        ys += [r["y"] for r in te]
        preds += [combined(m, rules, r["text"]) >= CUT for r in te]
    return metrics(ys, preds)


def score_on(m, rows):
    return metrics([r["y"] for r in rows], [combined(m, None, r["text"]) >= CUT for r in rows])


def main():
    rules = R.load()
    rows = load_data()
    tr, te = split(rows)
    ext = load_external()
    ext_tr, ext_te = split_external(ext)
    m = fit(tr, ext_tr, rules)
    text_only = fit(tr, ext_tr, [])
    ours_only = train([r["text"] for r in tr], [r["y"] for r in tr], rules)
    res = {
        "train": len(tr),
        "test": len(te),
        "external_train": len(ext_tr),
        "external_test": len(ext_te),
        "external_weight": EXT_WEIGHT,
        "cut": CUT,
        "held_out": evaluate(m, text_only, rules, te),
        "external_held_out": score_on(m, ext_te),
        "without_external": {"held_out": score_on(ours_only, te), "external_held_out": score_on(ours_only, ext_te)},
        "cross_val_5": cross_val(rows, rules, ext=ext_tr),
    }
    wrong = [{"text": r["text"], "y": r["y"], "score": combined(m, rules, r["text"])} for r in te if (combined(m, rules, r["text"]) >= CUT) != bool(r["y"])]
    res["held_out_mistakes"] = wrong
    (HERE / "metrics.json").write_text(json.dumps(res, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    full = fit(rows, ext, rules)
    export(full, MODEL_PATH)
    print(json.dumps({k: v for k, v in res.items() if k != "held_out_mistakes"}, indent=1))
    for w in wrong:
        print(w)


if __name__ == "__main__":
    main()
