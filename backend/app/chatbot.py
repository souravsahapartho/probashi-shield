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
COUNTRIES = json.loads((DATA_DIR / "countries.json").read_text(encoding="utf-8"))["countries"]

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
JS_PAIR = re.compile(r'\["([^"\]]*[ঀ-৿][^"\]]*)",\s*"([^"\]]+)"\]')

BANGLISH = {
    "khoroch": "cost খরচ",
    "khorch": "cost খরচ",
    "khoros": "cost খরচ",
    "khorc": "cost খরচ",
    "taka": "cost টাকা",
    "tk": "cost টাকা",
    "dam": "cost price",
    "koto": "cost কত",
    "dalal": "agent দালাল",
    "agency": "agent agency এজেন্সি",
    "ejent": "agent এজেন্ট",
    "license": "licence লাইসেন্স rl",
    "lisens": "licence লাইসেন্স rl",
    "laisens": "licence লাইসেন্স rl",
    "asol": "real verified যাচাই",
    "nokol": "fake scam প্রতারণা",
    "vua": "fake scam ভুয়া",
    "bhua": "fake scam ভুয়া",
    "bhuya": "fake scam ভুয়া",
    "protarona": "scam প্রতারণা",
    "protarok": "scam প্রতারণা",
    "thokbaz": "scam প্রতারণা",
    "thokse": "scam প্রতারণা",
    "thokche": "scam প্রতারণা",
    "dhoka": "scam প্রতারণা",
    "obhijog": "report complaint অভিযোগ",
    "ovijog": "report complaint অভিযোগ",
    "ovijoog": "report complaint অভিযোগ",
    "dutabas": "embassy দূতাবাস mission হাইকমিশন",
    "dutavas": "embassy দূতাবাস mission হাইকমিশন",
    "dutabash": "embassy দূতাবাস mission হাইকমিশন",
    "ivac": "indian visa application centre ভারতীয় ভিসা আবেদন কেন্দ্র",
    "bipod": "trouble emergency helpline বিপদ",
    "bipode": "trouble emergency helpline বিপদ",
    "bipde": "trouble emergency helpline বিপদ",
    "jhamela": "trouble emergency helpline",
    "rosid": "receipt রসিদ vault",
    "roshid": "receipt রসিদ vault",
    "dhap": "step ধাপ tracker",
    "chakri": "job চাকরি offer",
    "chakuri": "job চাকরি offer",
    "kaj": "job work কাজ",
    "offer": "offer অফার scan",
    "bisa": "visa ভিসা",
    "bhisa": "visa ভিসা",
    "medikel": "medical মেডিকেল",
    "prosikkhon": "training প্রশিক্ষণ",
    "proshikkhon": "training প্রশিক্ষণ",
    "trening": "training প্রশিক্ষণ",
    "bima": "insurance বিমা",
    "rin": "loan ঋণ",
    "lon": "loan ঋণ",
    "sud": "interest সুদ loan",
    "smart": "smart card স্মার্ট কার্ড",
    "kard": "card কার্ড",
    "pasport": "passport পাসপোর্ট",
    "bidesh": "abroad বিদেশ",
    "probashi": "migrant প্রবাসী",
    "probasi": "migrant প্রবাসী",
    "helpline": "helpline হেল্পলাইন",
    "fon": "phone helpline",
    "phone": "phone helpline",
    "saudi": "saudi সৌদি",
    "soudi": "saudi সৌদি",
    "malaysia": "malaysia মালয়েশিয়া",
    "malayshia": "malaysia মালয়েশিয়া",
    "maloyesia": "malaysia মালয়েশিয়া",
    "dubai": "uae dubai আমিরাত",
    "kuwait": "kuwait কুয়েত",
    "kuet": "kuwait কুয়েত",
    "katar": "qatar কাতার",
    "oman": "oman ওমান",
    "singapur": "singapore সিঙ্গাপুর",
    "jordan": "jordan জর্ডান",
    "romania": "romania রোমানিয়া",
    "itali": "italy ইতালি",
    "japan": "japan জাপান",
    "korea": "korea কোরিয়া",
    "bahrain": "bahrain বাহরাইন",
    "lebanon": "lebanon লেবানন",
    "maldiv": "maldives মালদ্বীপ",
    "dilli": "delhi নয়াদিল্লি",
    "delhi": "delhi নয়াদিল্লি",
    "দিল্লি": "delhi নয়াদিল্লি",
    "kolkata": "kolkata কলকাতা",
    "kolkatta": "kolkata কলকাতা",
    "calcutta": "kolkata কলকাতা",
    "ভিসা": "visa",
    "visa": "visa ভিসা",
    "hai": "high",
    "haikomison": "high commission হাইকমিশন",
    "hicommission": "high commission হাইকমিশন",
    "হাইকমিশন": "high commission দূতাবাস embassy",
    "দূতাবাস": "embassy হাইকমিশন",
    "embassy": "দূতাবাস হাইকমিশন",
}
SUFFIX_BN = ("গুলোর", "গুলো", "দের", "\u09dfের", "ের", "েরা", "তে", "কে", "রা", "টি", "টা", "\u09df", "ে")
SUFFIX_EN = ("er", "te", "e", "r", "y")
GENERIC = set("united arab republic of the and south north states kingdom islands new".split())
GENERIC_BN = set("দক্ষিণ সংযুক্ত আরব যুক্ত".split())
BANGLISH_WORDS = set(
    "ami amar amra apni apnar tumi tomar kivabe kibhabe kemne kemon ki kii koto kotha kothay keno ke kar kake "
    "jabo jete jaite jacchi jai jay jaben hobe hoy hoibo hoyeche korbo korte koro koren korben korbe lagbe lage "
    "ache achhe nai nei na naki kintu tahole ekhon ekta ektu bhai apu vai somossa somoshsha dorkar chai chaile "
    "bolen bolo bujhbo bujhi jani janben dite dile nite nibe pabo paoa paowa theke diye jonno sathe moto "
    "khoroch khorch khoros taka dalal dutabas dutavas dutabash bipod bipode rosid roshid chakri chakuri bidesh probashi "
    "probasi protarona obhijog ovijog lisens bhisa bisa medikel jabo jaoa jawa jete kon konta kono valo bhalo kharap "
    "porle pore porchi thik kemon korechi diyechi niyeche bole boleche dey dibe dibo shudhu sudhu onek beshi kom".split()
)


@dataclass
class Chunk:
    title: str
    url: str
    bn: str
    en: str
    words: set = field(default_factory=set)
    iso: str = ""


def stems(w: str) -> list:
    if not BANGLA.search(w):
        return []
    out = [w[: -len(x)] for x in SUFFIX_BN if w.endswith(x) and len(w) - len(x) >= 2]
    if w.endswith("র") and len(w) > 3 and "\u09be" <= w[-2] <= "\u09cc":
        out.append(w[:-1])
    return out


def tokens(text: str) -> list:
    out = []
    for w in WORD.findall(text.lower().translate(BN_DIGITS).replace("\u09af\u09bc", "\u09df")):
        out.append(w)
        out.extend(stems(w))
    return out


def words(text: str) -> set:
    return {w for w in tokens(text) if w not in STOP and len(w) > 1}


def name_words(name: str) -> list:
    return [
        w
        for w in WORD.findall(name.lower().replace("\u09af\u09bc", "\u09df"))
        if w not in GENERIC and w not in GENERIC_BN and len(w) > 2
    ]


@lru_cache
def country_words() -> dict:
    out = {}
    for iso, c in COUNTRIES.items():
        for a in c["aliases"]:
            for w in WORD.findall(a.lower().replace("\u09af\u09bc", "\u09df")):
                out.setdefault(w, iso)
        for w in name_words(c["en"]) + name_words(c["bn"]):
            out.setdefault(w, iso)
    emb = json.loads((DATA_DIR / "embassies.json").read_text(encoding="utf-8"))
    for m in emb.get("missions", []):
        for w in name_words(m["city"]) + name_words(m.get("cityBn") or ""):
            out.setdefault(w, m["iso"])
    out.setdefault("দিল্লি", "IN")
    return out


def countries_in(text: str) -> list:
    known = country_words()
    found = []
    for w in WORD.findall(text.lower().replace("\u09af\u09bc", "\u09df")):
        iso = known.get(w)
        if not iso:
            for s in stems(w) if BANGLA.search(w) else [w[: -len(x)] for x in SUFFIX_EN if w.endswith(x)]:
                if known.get(s):
                    iso = known[s]
                    break
        if iso and iso not in found:
            found.append(iso)
    return found


def expand(text: str) -> str:
    extra = [BANGLISH[w] for w in tokens(text) if w in BANGLISH]
    for iso in countries_in(text):
        c = COUNTRIES[iso]
        extra.extend(name_words(c["en"]) + name_words(c["bn"]))
    return text + (" " + " ".join(extra) if extra else "")


def country(iso: str) -> tuple[str, str]:
    c = COUNTRIES.get(iso) or {}
    return c.get("bn", iso), c.get("en", iso)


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
        script = ROOT / "js" / "p" / f"{name}.js"
        if script.exists():
            for b, e in JS_PAIR.findall(script.read_text(encoding="utf-8")):
                b, e = html.unescape(b).strip(), html.unescape(e).strip()
                if len(b) > 2 and "<" not in b:
                    pairs.append((b, e))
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
        year = f", {r['source_year']}" if r.get("source_year") else ""
        out.append(
            Chunk(
                "খরচ যাচাই / Cost check",
                SITE + "/cost-check",
                f"{r['country_bn']} যেতে সরকারি নির্ধারিত সর্বোচ্চ খরচ {r['max_cost_bdt']:,} টাকা (সূত্র: {r['source']}{year})।",
                f"The government maximum cost to go to {r['country_en']} is {r['max_cost_bdt']:,} BDT (source: {r['source']}{year}).",
                iso=r["country_key"].upper(),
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
    abroad: dict[str, list] = {}
    home: dict[str, list] = {}
    for m in emb.get("missions", []):
        cbn, cen = country(m["iso"])
        abroad.setdefault(m["iso"], []).append(m)
        phones = ", ".join(m.get("phones") or [])
        mails = ", ".join(m.get("emails") or [])
        extra_bn = f" জরুরি নম্বর {m['emergency']}।" if m.get("emergency") else ""
        extra_en = f" Emergency number {m['emergency']}." if m.get("emergency") else ""
        web = m.get("web") or ""
        out.append(
            Chunk(
                f"{m.get('nameBn') or m['name']} ({cbn})",
                web or SITE + "/embassies",
                f"{cbn}-তে বাংলাদেশের মিশন (বিপদে পড়লে, পাসপোর্ট বা কাজের সমস্যায় এখানে যোগাযোগ): {m.get('nameBn') or m['name']}, {m.get('cityBn') or m['city']}, {cbn}। ঠিকানা: {m.get('address') or '-'}। ফোন: {phones or '-'}। ইমেইল: {mails or '-'}। সময়: {m.get('hoursBn') or m.get('hours') or '-'}।{extra_bn} ওয়েবসাইট: {web or '-'}।",
                f"Bangladesh mission in {cen} (for help, passports and work problems there): {m['name']}, {m['city']}, {cen}. Address: {m.get('address') or '-'}. Phone: {phones or '-'}. Email: {mails or '-'}. Hours: {m.get('hours') or '-'}.{extra_en} Website: {web or '-'}.",
                iso=m["iso"],
            )
        )
    for m in emb.get("inbd", []):
        cbn, cen = country(m["iso"])
        home.setdefault(m["iso"], []).append(m)
        phones = ", ".join(m.get("phones") or [])
        mails = ", ".join(m.get("emails") or [])
        out.append(
            Chunk(
                f"{m['nameBn']} (বাংলাদেশে)",
                m.get("web") or SITE + "/embassies",
                f"বাংলাদেশে {cbn}-এর অফিস (ভিসা ও {cbn}-এর কাগজপত্রের জন্য): {m['nameBn']}, {m['cityBn']}, বাংলাদেশ। ঠিকানা: {m.get('address') or '-'}। ফোন: {phones or '-'}। ইমেইল: {mails or '-'}। সময়: {m.get('hoursBn') or '-'}। ওয়েবসাইট: {m.get('web') or '-'}।",
                f"{cen}'s office in Bangladesh (for {cen} visas and papers): {m['name']}, {m['city']}, Bangladesh. Address: {m.get('address') or '-'}. Phone: {phones or '-'}. Email: {mails or '-'}. Hours: {m.get('hours') or '-'}. Website: {m.get('web') or '-'}.",
                iso=m["iso"],
            )
        )
    cost_of = {r["country_key"].upper(): r for r in rows}
    far = emb.get("inbdFrom") or {}
    for iso in sorted(set(abroad) | set(home) | set(far)):
        cbn, cen = country(iso)
        a_bn = "; ".join(f"{m.get('nameBn') or m['name']}" for m in abroad.get(iso, [])) or "আমাদের তালিকায় নেই"
        a_en = "; ".join(m["name"] for m in abroad.get(iso, [])) or "not in our list"
        if home.get(iso):
            h_bn = "; ".join(m["nameBn"] for m in home[iso])
            h_en = "; ".join(m["name"] for m in home[iso])
        elif iso in far:
            h_bn = f"বাংলাদেশে অফিস নেই, {far[iso]['cityBn']}-এর দূতাবাস বাংলাদেশের কাজ দেখে"
            h_en = f"no office in Bangladesh; the embassy in {far[iso]['city']} covers Bangladesh"
        else:
            h_bn, h_en = "আমাদের তালিকায় নেই", "not in our list"
        r = cost_of.get(iso)
        c_bn = (
            f"সরকারি সর্বোচ্চ খরচ {r['max_cost_bdt']:,} টাকা।"
            if r
            else "এই দেশে কাজে যাওয়ার সরকারি খরচের সীমা আমাদের তালিকায় নেই, বিএমইটিতে জেনে নিন।"
        )
        c_en = (
            f"Government maximum cost {r['max_cost_bdt']:,} BDT."
            if r
            else "We have no government cost limit for this country; ask BMET."
        )
        out.append(
            Chunk(
                f"{cbn} / {cen}",
                SITE + "/embassies?q=" + cen.replace(" ", "+"),
                f"{cbn} ({cen})। {cbn}-তে বাংলাদেশের মিশন: {a_bn}। বাংলাদেশে {cbn}-এর দূতাবাস/অফিস: {h_bn}। {c_bn} সব ঠিকানা ও ফোন দূতাবাস পাতায়।",
                f"{cen}. Bangladesh missions in {cen}: {a_en}. {cen}'s offices in Bangladesh: {h_en}. {c_en} All addresses and phones are on the embassy page.",
                iso=iso,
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
    want = words(expand(question))
    if not want:
        return []
    places = countries_in(question)
    if places:
        limit = max(limit, 18)
    scored = []
    for c in chunks:
        if places and c.iso and c.iso not in places:
            continue
        hit = want & c.words
        if hit:
            score = sum(idf.get(w, 0) for w in hit)
            if c.iso and c.iso in places:
                score += 40
            scored.append((score, c))
    scored.sort(key=lambda x: -x[0])
    return [c for _, c in scored[:limit]]


def scrub(text: str) -> str:
    for pattern, mark in SECRET:
        text = pattern.sub(mark, text)
    return text


def language(text: str, fallback: str) -> str:
    if BANGLA.search(text):
        return "bn"
    latin = re.findall(r"[a-z]+", text.lower())
    if latin:
        hits = sum(1 for w in latin if w in BANGLISH_WORDS)
        return "bn" if hits and (hits >= 2 or hits * 4 >= len(latin)) else "en"
    return fallback


def instructions(lang: str, page: str) -> str:
    tongue = (
        "Answer in Bangla, written only in Bangla script, even if the person wrote Bangla in English letters (Banglish)."
        if lang == "bn"
        else "Answer in plain, simple English. But if the message is really Bangla written in English letters "
        "(Banglish, for example 'saudi jete koto taka lage'), answer in Bangla, written only in Bangla script."
    )
    banglish = (
        "People often write Banglish: Bangla words in English letters with loose spelling, such as 'khoroch' (cost), "
        "'dalal' (broker), 'dutabas' (embassy), 'bipode porle' (if in trouble), 'kivabe' (how), 'lagbe' (is needed). "
        "Read the meaning, not the spelling, and answer the real question.\n"
    )
    return (
        "You are Probashi Shield's helper. Probashi Shield is a free website that helps people from Bangladesh "
        "go abroad for work safely: check a recruiting agent's licence, compare the cost with the government limit, "
        "spot scam job offers, keep receipts, follow the migration steps, report scams and find embassy contacts.\n"
        f"{tongue}\n"
        f"{banglish}"
        "Many readers have little schooling. Use short sentences and everyday words. Explain step by step when it helps. "
        "Be warm and respectful. Keep most answers under 120 words, but a list of offices may be longer. Use '- ' at the start of a line for a list. "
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
        "Embassies: the CONTEXT has two kinds of office. A country's own embassy, high commission or visa centre inside "
        "Bangladesh handles that country's visas. Bangladesh's embassy or high commission in that country helps people "
        "who are already there. When someone asks about a country's embassy without saying which, give both kinds, "
        "the main office of each first with its phone, and list every other office in the CONTEXT for that country by name "
        "and city. Copy phone numbers, addresses and links exactly as written in the CONTEXT. If no country is named, ask which country.\n"
        "If the CONTEXT has no government cost limit for a country, say so plainly and point to BMET; never guess a cost.\n"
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
        "generationConfig": {"temperature": 0.3, "maxOutputTokens": 1400},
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
    rows = [f"- {(c.bn if lang == 'bn' else c.en)[:280]} {c.url}" for c in chunks[:5]]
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
    if BANGLA.search(text):
        lang = "bn"
    if lang == "bn":
        text = re.sub(r"[\u0900-\u0963\u0966-\u097f]", lambda m: chr(ord(m.group()) + 0x80), text)
    return {"text": tidy(text, allowed)[:4500], "lang": lang, "sources": sources[:6], "mode": "ai"}
