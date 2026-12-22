import itertools
import json
from pathlib import Path

from evaluate import load, score, split

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / "data" / "chat-tuning.json"

GRID = {
    "k1": [0.8, 1.2, 1.6, 2.0],
    "b": [0.3, 0.5, 0.75, 0.9],
    "qa": [1.0, 1.3, 1.6],
    "head": [0.0, 0.5, 1.0, 1.5],
}


def fit(train):
    best, best_key = None, None
    for values in itertools.product(*GRID.values()):
        opts = dict(zip(GRID, values))
        s = score(train, **opts)
        key = (s["top1"], s["top3"], -abs(opts["k1"] - 1.2), -abs(opts["b"] - 0.75))
        if best_key is None or key > best_key:
            best, best_key = opts, key
    return best


if __name__ == "__main__":
    rows = load()
    train, test = split(rows)
    opts = fit(train)
    held = score(test, **opts)
    plain = score(test, k1=1.2, b=0.75, qa=1.0, head=1.0)
    OUT.write_text(json.dumps({**opts, "near": 40.0}, indent=1) + "\n", encoding="utf-8")
    metrics = {
        "questions": len(rows),
        "train": len(train),
        "test": len(test),
        "chosen": opts,
        "held_out": {"tuned": {k: held[k] for k in ("top1", "top3")}, "default": {k: plain[k] for k in ("top1", "top3")}},
        "all_questions": {k: v for k, v in score(rows, **opts).items() if k != "misses"},
        "held_out_misses": held["misses"],
    }
    (HERE / "metrics.json").write_text(json.dumps(metrics, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps(metrics, ensure_ascii=False, indent=1))
