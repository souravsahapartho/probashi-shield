import re
import unicodedata

DIM = 1 << 14
NGRAMS = (2, 3, 4)
BN_DIGITS = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")


def norm(text):
    t = unicodedata.normalize("NFC", text).lower().translate(BN_DIGITS)
    t = re.sub(r"[0-9]+", "0", t)
    t = re.sub(r"[^a-z0-9\u0980-\u09ff]+", " ", t)
    return t.strip()


def fnv(s):
    h = 2166136261
    for ch in s:
        h ^= ord(ch)
        h = (h * 16777619) & 0xFFFFFFFF
    return h


def grams(text):
    out = []
    for w in norm(text).split():
        w = " " + w + " "
        for n in NGRAMS:
            out.extend(w[i:i + n] for i in range(len(w) - n + 1))
    return out


def vector(text):
    v = {}
    for g in grams(text):
        k = fnv(g) % DIM
        v[k] = 1.0
    if v:
        s = len(v) ** -0.5
        v = {k: s for k in v}
    return v
