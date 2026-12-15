import json
import re
import threading
import urllib.error
import urllib.request
from collections import OrderedDict
from functools import lru_cache

from .config import DATA_DIR, get_settings

URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

PATTERN = {
    "bn": "লেখার ধরন আমাদের সংগ্রহে থাকা প্রতারণার বিজ্ঞাপনের সাথে মেলে",
    "en": "The wording looks like the scam offers in our collection",
}

LEVEL = {
    "high": ("উচ্চ ঝুঁকি", "high risk"),
    "medium": ("মাঝারি ঝুঁকি", "medium risk"),
    "low": ("কম ঝুঁকি", "low risk"),
}

ADVICE = {
    "high": (
        "টাকা পাঠাবেন না। আগে এজেন্টের লাইসেন্স যাচাই করুন।",
        "Do not send money. Check the agent's licence first.",
    ),
    "medium": ("টাকা দেওয়ার আগে এজেন্টের কাছে লিখিতভাবে জানতে চান।", "Before paying, ask the agent in writing."),
    "low": ("তবুও লাইসেন্স আর চুক্তিপত্র যাচাই করে নিন।", "Still check the licence and the contract."),
}

BANGLA = re.compile(r"[ঀ-৿]")
DIGITS = re.compile(r"[0-9০-৯]+")
FOREIGN = re.compile(r"[^\W\d_ঀ-৿]")
BN_DIGITS = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")


@lru_cache
def rule_text() -> dict[str, dict]:
    data = json.loads((DATA_DIR / "risk-rules.json").read_text(encoding="utf-8"))
    found = {r["id"]: {"bn": r["bn"], "en": r["en"]} for r in data["rules"]}
    found["pattern"] = PATTERN
    return found


def facts(score: int, level: str, bad: list[str], good: list[str], lang: str) -> str:
    rules = rule_text()
    i = 0 if lang == "bn" else 1

    def pick(ids):
        return [rules[r]["bn" if lang == "bn" else "en"] for r in ids if r in rules]

    lines = [
        f"level: {LEVEL[level][i]}",
        "warning signs: " + ("; ".join(pick(bad)) or "none"),
        "good signs: " + ("; ".join(pick(good)) or "none"),
        f"advice: {ADVICE[level][i]}",
    ]
    return "\n".join(lines)


def prompt(score: int, level: str, bad: list[str], good: list[str], lang: str) -> str:
    tongue = "Bangla, written only in Bangla script" if lang == "bn" else "plain, simple English"
    words = "Use no English words at all.\n" if lang == "bn" else ""
    rules = (
        "Use only the facts below. Do not add any new fact, number, name, place, law, phone number or link. "
        "Never say that an agency or person is a fraud or a criminal. "
        "A warning sign is never a reason the risk is low. "
        "Talk about this job offer as a whole, in the present tense. "
        "Do not mention the score and do not write any number. The screen already shows the score.\n"
    )
    return (
        "You explain a job-offer scam check to a person from Bangladesh who wants to work abroad. "
        "Many readers have little schooling, so use short, warm, everyday words.\n"
        f"Write 2 or 3 short sentences in {tongue}.\n{words}{rules}\n"
        "FACTS\n" + facts(score, level, bad, good, lang)
    )


def clean(text: str, score: int, lang: str) -> str | None:
    text = " ".join((text or "").split()).strip()
    if not text or len(text) > 700:
        return None
    if "http" in text.lower() or "www." in text.lower() or "@" in text:
        return None
    if lang == "bn" and (FOREIGN.search(text) or len(BANGLA.findall(text)) < len(text) * 0.5):
        return None
    if DIGITS.search(text):
        return None
    return text


def call_gemini(text: str) -> str:
    s = get_settings()
    body = json.dumps(
        {
            "contents": [{"role": "user", "parts": [{"text": text}]}],
            "generationConfig": {"temperature": 0.3, "maxOutputTokens": 400},
        }
    ).encode()
    req = urllib.request.Request(
        URL.format(model=s.gemini_model),
        data=body,
        headers={"Content-Type": "application/json", "x-goog-api-key": s.gemini_api_key},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=8) as r:
        data = json.loads(r.read().decode("utf-8"))
    parts = data["candidates"][0]["content"]["parts"]
    return "".join(p.get("text", "") for p in parts)


class Cache:
    def __init__(self, size: int = 500):
        self.size = size
        self._items: OrderedDict = OrderedDict()
        self._lock = threading.Lock()

    def get(self, key):
        with self._lock:
            if key in self._items:
                self._items.move_to_end(key)
                return self._items[key]
        return None

    def put(self, key, value) -> None:
        with self._lock:
            self._items[key] = value
            self._items.move_to_end(key)
            while len(self._items) > self.size:
                self._items.popitem(last=False)

    def clear(self) -> None:
        with self._lock:
            self._items.clear()


cache = Cache()


def explain(score: int, level: str, bad: list[str], good: list[str], lang: str, ask=None) -> str | None:
    if not get_settings().gemini_api_key:
        return None
    key = (score, level, tuple(bad), tuple(good), lang)
    hit = cache.get(key)
    if hit:
        return hit
    if ask is not None and not ask():
        return None
    try:
        text = clean(call_gemini(prompt(score, level, bad, good, lang)), score, lang)
    except (urllib.error.URLError, TimeoutError, OSError, KeyError, IndexError, ValueError):
        return None
    if text:
        cache.put(key, text)
    return text
