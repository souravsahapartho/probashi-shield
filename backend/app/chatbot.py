import html
import json
import math
import re
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from functools import lru_cache

from .config import DATA_DIR, ROOT, get_settings
from .explainer import URL

SITE = "https://probashi-shield-bd.vercel.app"

PAGES = [
    "index",
    "check-agent",
    "cost-check",
    "scan-offer",
    "tracker",
    "vault",
    "report",
    "embassies",
    "agents",
    "learn",
    "about",
    "pricing",
    "agency",
    "ngo",
    "impact",
]

OFFICIAL = json.loads((DATA_DIR / "official-sources.json").read_text(encoding="utf-8"))["sources"]

STOP = set(
    "the a an is are was to of in on for and or how what who where when why do does can i my me you your it this that "
    "with from be by at as kivabe ki ke keno kothay ami amar ar ba ei oi "
    "কি কী কে কেন কোথায় কীভাবে কিভাবে আমি আমার আর বা এই ওই যে করে করব করবো হয় হবে আছে না তো".split()
)
WORD = re.compile(r"[a-z0-9]+|[ঀ-৿]+")
BANGLA = re.compile(r"[ঀ-৿]")
LINK = re.compile(r"https?://[^\s)\]>\"'，。]+")
SECRET = [
    (re.compile(r"(?<!\d)(?:\+?88)?0?1[3-9]\d{8}(?!\d)"), "[phone]"),
    (re.compile(r"(?<![\w])[A-Z]{1,2}\d{7,8}(?![\w])"), "[passport]"),
    (re.compile(r"(?<!\d)\d{10,17}(?!\d)"), "[number]"),
    (re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+"), "[email]"),
]
BN_DIGITS = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")


@dataclass
class Chunk:
    title: str
    url: str
    bn: str
    en: str
    words: set = field(default_factory=set)


def words(text: str) -> set:
    return {w for w in WORD.findall(text.lower().translate(BN_DIGITS)) if w not in STOP and len(w) > 1}


def page_pairs(raw: str) -> tuple[str, str, list[tuple[str, str]]]:
    title = re.search(r"<title>(.*?)</title>", raw, re.S)
    title_bn = html.unescape(title.group(1)).split("|")[0].strip() if title else ""
    body = re.search(r'<body[^>]*data-title-en="([^"]*)"', raw)
    title_en = html.unescape(body.group(1)).split("|")[0].strip() if body else title_bn
    main = re.search(r"<main.*?</main>", raw, re.S)
    part = main.group(0) if main else ""
    part = re.sub(r"<(script|style|noscript)[^>]*>.*?</\1>", "", part, flags=re.S)
    pairs = []
    for en, bn in re.findall(r'data-en="([^"]+)"[^>]*>([^<]+)', part):
        bn, en = html.unescape(bn).strip(), html.unescape(en).strip()
        if len(bn) > 2 and BANGLA.search(bn):
            pairs.append((bn, en))
    return title_bn, title_en, pairs


def site_chunks() -> list[Chunk]:
    out = []
    for name in PAGES:
        path = ROOT / f"{name}.html"
        if not path.exists():
            continue
        title_bn, title_en, pairs = page_pairs(path.read_text(encoding="utf-8"))
        url = SITE + ("/" if name == "index" else f"/{name}")
        bn, en = [], []
        for b, e in pairs:
            bn.append(b)
            en.append(e)
            if sum(len(x) for x in bn) > 700:
                out.append(Chunk(f"{title_bn} / {title_en}", url, " ".join(bn), " ".join(en)))
                bn, en = [], []
        if bn:
            out.append(Chunk(f"{title_bn} / {title_en}", url, " ".join(bn), " ".join(en)))
    return out


def data_chunks() -> list[Chunk]:
    out = []
    costs = json.loads((DATA_DIR / "cost-references.json").read_text(encoding="utf-8"))
    rows = costs if isinstance(costs, list) else costs.get("rows", [])
    for r in rows:
        out.append(
            Chunk(
                "খরচ যাচাই / Cost check",
                SITE + "/cost-check",
                f"{r['country_bn']} যেতে সরকারি নির্ধারিত সর্বোচ্চ খরচ {r['max_cost_bdt']} টাকা (সূত্র: {r['source']}, {r['source_year']})।",
                f"The government maximum cost to go to {r['country_en']} is {r['max_cost_bdt']} BDT (source: {r['source']}, {r['source_year']}).",
            )
        )
    emb = json.loads((DATA_DIR / "embassies.json").read_text(encoding="utf-8"))
    hot = emb.get("hotline") or {}
    if hot:
        out.append(
            Chunk(
                "প্রবাসী হেল্পলাইন / Migrant helpline",
                hot.get("url") or SITE + "/embassies",
                f"প্রবাসীদের সরকারি হেল্পলাইন: দেশ থেকে {hot.get('local')}, বিদেশ থেকে {hot.get('abroad')}।",
                f"Government helpline for migrants: {hot.get('local')} from Bangladesh, {hot.get('abroad')} from abroad.",
            )
        )
    for m in emb.get("missions", []):
        phones = ", ".join(m.get("phones") or [])
        mails = ", ".join(m.get("emails") or [])
        extra_bn = f" জরুরি নম্বর {m['emergency']}।" if m.get("emergency") else ""
        extra_en = f" Emergency number {m['emergency']}." if m.get("emergency") else ""
        out.append(
            Chunk(
                f"{m.get('nameBn') or m['name']}",
                m.get("web") or SITE + "/embassies",
                f"{m.get('nameBn') or m['name']} ({m.get('cityBn') or m['city']}, {m['iso']})। ঠিকানা: {m.get('address') or '-'}। ফোন: {phones or '-'}। ইমেইল: {mails or '-'}। সময়: {m.get('hoursBn') or m.get('hours') or '-'}।{extra_bn}",
                f"{m['name']} ({m['city']}, {m['iso']}). Address: {m.get('address') or '-'}. Phone: {phones or '-'}. Email: {mails or '-'}. Hours: {m.get('hours') or '-'}.{extra_en}",
            )
        )
    rules = json.loads((DATA_DIR / "risk-rules.json").read_text(encoding="utf-8"))
    signs = rules.get("rules", [])
    for i in range(0, len(signs), 6):
        part = signs[i : i + 6]
        out.append(
            Chunk(
                "অফার স্ক্যান / Offer scan",
                SITE + "/scan-offer",
                "প্রতারণার সতর্ক চিহ্ন: " + "; ".join(r["bn"] for r in part),
                "Warning signs of a scam offer: " + "; ".join(r["en"] for r in part),
            )
        )
    for o in OFFICIAL:
        out.append(Chunk(o["title"], o["url"], o["bn"], o["en"]))
    return out


@lru_cache
def library() -> tuple[list[Chunk], dict[str, float]]:
    chunks = site_chunks() + data_chunks()
    for c in chunks:
        c.words = words(c.title + " " + c.bn + " " + c.en)
    seen: dict[str, int] = {}
    for c in chunks:
        for w in c.words:
            seen[w] = seen.get(w, 0) + 1
    n = len(chunks) or 1
    idf = {w: math.log(1 + n / k) for w, k in seen.items()}
    return chunks, idf


def find(question: str, limit: int = 8) -> list[Chunk]:
    chunks, idf = library()
    want = words(question)
    if not want:
        return []
    scored = []
    for c in chunks:
        hit = want & c.words
        if hit:
            scored.append((sum(idf.get(w, 0) for w in hit), c))
    scored.sort(key=lambda x: -x[0])
    return [c for _, c in scored[:limit]]


def scrub(text: str) -> str:
    for pattern, mark in SECRET:
        text = pattern.sub(mark, text)
    return text


def language(text: str, fallback: str) -> str:
    if BANGLA.search(text):
        return "bn"
    if re.search(r"[a-zA-Z]", text):
        latin = text.lower()
        if re.search(
            r"\b(ami|amar|kivabe|kemne|ki|koto|taka|jabo|dalal|bhai|apni|keno|kothay|hobe|korbo|lagbe|ache|nai)\b",
            latin,
        ):
            return "bn"
        return "en"
    return fallback


def instructions(lang: str, page: str) -> str:
    tongue = (
        "Answer in Bangla, written only in Bangla script, even if the person wrote Bangla in English letters."
        if lang == "bn"
        else "Answer in plain, simple English."
    )
    return (
        "You are Probashi Shield's helper. Probashi Shield is a free website that helps people from Bangladesh "
        "go abroad for work safely: check a recruiting agent's licence, compare the cost with the government limit, "
        "spot scam job offers, keep receipts, follow the migration steps, report scams and find embassy contacts.\n"
        f"{tongue}\n"
        "Many readers have little schooling. Use short sentences and everyday words. Explain step by step when it helps. "
        "Be warm and respectful. Keep most answers under 120 words. Use '- ' at the start of a line for a list. "
        "You may use **bold** for one or two key words.\n"
        "Facts: use the CONTEXT below and, when you have search, official Bangladesh government websites "
        "(gov.bd, BMET, Ami Probashi, the Ministry, Wage Earners' Welfare Board, Probashi Kallyan Bank, Bangladesh missions). "
        "Never make up a number, fee, law, phone number, address or link. If you are not sure, say so and point to the official "
        "website or the helpline from the CONTEXT. Put full links (https://...) only when they come from the CONTEXT or your search.\n"
        "Never say that a named agency or person is a fraud or a criminal. You may report licence status and complaint counts "
        "from the CONTEXT, and advise checking with BMET.\n"
        "Never ask for a passport number, bank account, password or one-time code. If the person shares one, tell them not to.\n"
        "If someone is in danger abroad, first tell them to contact the nearest Bangladesh mission or the helpline from the CONTEXT.\n"
        "Stay on migration, overseas work, this website and closely related money and safety questions. For anything else, "
        "say politely that you can only help with going abroad for work.\n"
        "When a tool on this website would help, name it and give its link from the CONTEXT.\n"
        f"The person is on this page: {page or '/'}\n"
    )


def context_text(chunks: list[Chunk], lang: str, agency: list[dict]) -> str:
    lines = []
    for c in chunks:
        body = c.bn if lang == "bn" else c.en
        lines.append(f"[{c.title}] ({c.url})\n{body}")
    for a in agency:
        status = a.get("licenceStatus")
        lines.append(
            f"[Agency licence record from Probashi Shield's own database] {a['rlNo']} {a['name']}: licence status {status}, "
            f"valid until {a.get('validUntil') or 'unknown'}, confirmed complaints {a.get('confirmedReports', 0)}, "
            f"documents checked by our team: {'yes' if a.get('documentsVerified') else 'no'}. Source: {a['source'].get('name')}."
        )
    return "\n\n".join(lines)


def call(contents: list[dict], system: str, search: bool, wait: int = 15) -> dict:
    s = get_settings()
    body = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": contents,
        "generationConfig": {"temperature": 0.3, "maxOutputTokens": 700},
    }
    if search:
        body["tools"] = [{"google_search": {}}]
    req = urllib.request.Request(
        URL.format(model=s.gemini_model),
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": s.gemini_api_key},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=wait) as r:
        return json.loads(r.read().decode("utf-8"))


def read(data: dict) -> tuple[str, list[dict]]:
    cand = data["candidates"][0]
    text = "".join(p.get("text", "") for p in cand.get("content", {}).get("parts", []))
    found = []
    for g in (cand.get("groundingMetadata") or {}).get("groundingChunks", []) or []:
        web = g.get("web") or {}
        if web.get("uri"):
            found.append({"title": web.get("title") or "web", "url": web["uri"]})
    return text.strip(), found


def tidy(text: str, allowed: set[str]) -> str:
    def keep(m):
        url = m.group(0).rstrip(".,;")
        tail = m.group(0)[len(url) :]
        if any(url.startswith(a) for a in allowed) or ".gov.bd" in url:
            return url + tail
        return ""

    text = LINK.sub(keep, text)
    text = re.sub(r"\[([^\]]+)\]\(\s*\)", r"\1", text)
    return re.sub(r"\n{3,}", "\n\n", text).strip()


def fallback(chunks: list[Chunk], lang: str) -> str:
    if not chunks:
        return (
            "দুঃখিত, এই প্রশ্নের উত্তর এখন দিতে পারছি না। বিএমইটির ওয়েবসাইট https://bmet.gov.bd দেখুন বা প্রবাসী হেল্পলাইনে ফোন করুন।"
            if lang == "bn"
            else "Sorry, I can't answer that right now. Please see BMET at https://bmet.gov.bd or call the migrant helpline."
        )
    head = "এই তথ্যগুলো পেলাম:" if lang == "bn" else "Here is what I found:"
    rows = [f"- {(c.bn if lang == 'bn' else c.en)[:280]} {c.url}" for c in chunks[:3]]
    return head + "\n" + "\n".join(rows)


def answer(history: list[dict], page: str, ui_lang: str, agency: list[dict], ask=None) -> dict:
    question = history[-1]["text"]
    lang = language(question, ui_lang)
    recent = " ".join(m["text"] for m in history[-3:] if m["role"] == "user")
    chunks = find(recent)
    sources = []
    for c in chunks[:4]:
        if c.url not in [s["url"] for s in sources]:
            sources.append({"title": c.title, "url": c.url})
    if not get_settings().gemini_api_key or (ask is not None and not ask()):
        return {"text": fallback(chunks, lang), "lang": lang, "sources": sources, "mode": "search"}
    system = instructions(lang, page) + "\nCONTEXT\n" + context_text(chunks, lang, agency)
    contents = [
        {"role": "user" if m["role"] == "user" else "model", "parts": [{"text": scrub(m["text"])}]}
        for m in history[-8:]
    ]
    text, found = "", []
    for search in (True, False):
        try:
            text, found = read(call(contents, system, search, 18 if search else 12))
        except (urllib.error.URLError, TimeoutError, OSError, KeyError, IndexError, ValueError):
            continue
        if text:
            break
    if not text:
        return {"text": fallback(chunks, lang), "lang": lang, "sources": sources, "mode": "search"}
    allowed = {SITE} | {c.url for c in chunks} | {f["url"] for f in found} | {o["url"] for o in OFFICIAL}
    for f in found[:4]:
        sources.append(f)
    if lang == "bn":
        text = re.sub(r"[\u0900-\u0963\u0966-\u097f]", lambda m: chr(ord(m.group()) + 0x80), text)
    return {"text": tidy(text, allowed)[:3000], "lang": lang, "sources": sources[:6], "mode": "ai"}
