import argparse
import json
import subprocess
import sys
import tempfile
import time
import unicodedata
from pathlib import Path

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))
from preprocess import clean
from render import page, photo

LANGS = {"ben": "ben+eng", "eng": "eng", "hin": "hin+eng"}


def norm(s):
    return " ".join(unicodedata.normalize("NFC", s).split())


def lev(a, b):
    prev = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        cur = [i]
        for j, y in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x != y)))
        prev = cur
    return prev[-1]


def cer(truth, got):
    t, g = norm(truth), norm(got)
    return lev(t, g) / max(1, len(t))


def wer(truth, got):
    t, g = norm(truth).split(), norm(got).split()
    return lev(t, g) / max(1, len(t))


def ocr(img, langs):
    with tempfile.NamedTemporaryFile(suffix=".png") as f:
        img.save(f.name)
        r = subprocess.run(["tesseract", f.name, "-", "-l", langs, "--psm", "6"], capture_output=True, text=True, check=True)
    return r.stdout


def run(limit=None):
    texts = json.loads((HERE / "texts.json").read_text())
    rows = []
    for lang, langs in LANGS.items():
        for i, t in enumerate(texts[lang][:limit]):
            base = page(t, lang)
            seed = i * 7 + len(lang)
            for cond, img in (("clean", base), ("photo", photo(base, seed)), ("hard", photo(base, seed, True))):
                for pipe in ("raw", "pre"):
                    src = clean(img)[0] if pipe == "pre" else img
                    t0 = time.perf_counter()
                    got = ocr(src, langs)
                    rows.append({"lang": lang, "cond": cond, "pipe": pipe, "cer": cer(t, got), "wer": wer(t, got), "sec": time.perf_counter() - t0})
    return rows


def summary(rows):
    out = {}
    for r in rows:
        k = (r["lang"], r["cond"], r["pipe"])
        out.setdefault(k, []).append(r)
    res = []
    for (lang, cond, pipe), rs in sorted(out.items()):
        n = len(rs)
        res.append({"lang": lang, "cond": cond, "pipe": pipe, "n": n,
                    "cer": round(sum(r["cer"] for r in rs) / n, 4),
                    "wer": round(sum(r["wer"] for r in rs) / n, 4),
                    "char_acc": round(1 - sum(r["cer"] for r in rs) / n, 4)})
    return res


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int)
    ap.add_argument("--out", default=str(HERE / "results.json"))
    a = ap.parse_args()
    v = subprocess.run(["tesseract", "--version"], capture_output=True, text=True).stdout.split("\n")[0]
    res = summary(run(a.limit))
    Path(a.out).write_text(json.dumps({"tesseract": v, "psm": 6, "results": res}, ensure_ascii=False, indent=1) + "\n")
    for r in res:
        print(f'{r["lang"]:4} {r["cond"]:6} {r["pipe"]:4} n={r["n"]:2} CER={r["cer"]:.3f} WER={r["wer"]:.3f}')
