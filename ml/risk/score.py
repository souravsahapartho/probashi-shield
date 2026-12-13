import json
from pathlib import Path

import rules as R
from model import MODEL_PATH, load, prob

HERE = Path(__file__).resolve().parent
LOW, HIGH = 40, 70
PATTERN = {
    "bn": "লেখার ধরন আমাদের সংগ্রহে থাকা প্রতারণার বিজ্ঞাপনের সাথে মেলে",
    "en": "The wording looks like the scam offers in our collection",
}


class Scorer:
    def __init__(self, model_path=MODEL_PATH, rules_path=R.RULES_PATH):
        self.rules = R.load(rules_path)
        self.model = load(model_path, self.rules)
        self.rule_w = json.loads(Path(model_path).read_text(encoding="utf-8"))["rules"]

    def check(self, text, top=3):
        text = (text or "").strip()[:4000]
        if not text:
            return {"score": 0, "level": "low", "reasons": [], "good": []}
        score = round(100 * prob(self.model, text))
        found = R.hits(text, self.rules)
        bad = sorted((r for r in found if self.rule_w.get(r["id"], 0) > 0), key=lambda r: -r["weight"])
        good = sorted((r for r in found if self.rule_w.get(r["id"], 0) < 0), key=lambda r: r["weight"])
        level = "high" if score >= HIGH else "medium" if score >= LOW else "low"
        reasons = [{"id": r["id"], "bn": r["bn"], "en": r["en"]} for r in bad[:top]] if level != "low" else []
        if level != "low" and not reasons:
            reasons = [{"id": "pattern", **PATTERN}]
        return {
            "score": score,
            "level": level,
            "reasons": reasons,
            "good": [{"id": r["id"], "bn": r["bn"], "en": r["en"]} for r in good[:top]],
        }
