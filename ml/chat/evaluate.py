import json
import random
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "backend"))

from app import chatbot  # noqa: E402


def load():
    rows = []
    for line in (HERE / "questions.tsv").read_text(encoding="utf-8").splitlines()[1:]:
        if line.strip():
            q, want = line.split("\t")
            rows.append((q, want))
    return rows


def split(rows, seed=11):
    rnd = random.Random(seed)
    rows = rows[:]
    rnd.shuffle(rows)
    cut = len(rows) * 2 // 3
    return rows[:cut], rows[cut:]


def score(rows, **opts):
    one = three = 0
    misses = []
    for q, want in rows:
        found = chatbot.find(q, 8, **opts)
        text = [c.title + "\n" + c.bn + "\n" + c.en for c in found]
        if text and want in text[0]:
            one += 1
        if any(want in t for t in text[:3]):
            three += 1
        else:
            misses.append(q)
    n = len(rows) or 1
    return {"top1": round(one / n, 3), "top3": round(three / n, 3), "misses": misses}


if __name__ == "__main__":
    rows = load()
    print(json.dumps(score(rows), ensure_ascii=False, indent=1))
