import json
import re
from pathlib import Path

RULES_PATH = Path(__file__).resolve().parents[2] / "data" / "risk-rules.json"


def load(path=RULES_PATH):
    rules = json.loads(Path(path).read_text(encoding="utf-8"))["rules"]
    for r in rules:
        r["re"] = [re.compile(p, re.I) for p in r["patterns"]]
    return rules


def hits(text, rules):
    return [r for r in rules if any(p.search(text) for p in r["re"])]


def score(text, rules):
    return max(0, min(100, sum(r["weight"] for r in hits(text, rules))))
