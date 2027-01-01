import json
import math

import numpy as np

from features import DIM, NGRAMS, vector
import rules as R

MODEL_PATH = R.RULES_PATH.parent / "risk-model.json"


def row(text, rules):
    v = dict(vector(text))
    ids = {r["id"] for r in R.hits(text, rules)}
    for i, r in enumerate(rules):
        if r["id"] in ids:
            v[DIM + i] = 1.0
    return v


def matrix(texts, rules):
    x = np.zeros((len(texts), DIM + len(rules)), dtype=np.float32)
    for i, t in enumerate(texts):
        for k, v in row(t, rules).items():
            x[i, k] = v
    return x


def train(texts, labels, rules, l2=1e-3, lr=2.0, epochs=600, weights=None):
    x = matrix(texts, rules)
    y = np.asarray(labels, dtype=np.float32)
    sw = np.ones(len(y), dtype=np.float32) if weights is None else np.asarray(weights, dtype=np.float32)
    w = np.zeros(x.shape[1], dtype=np.float32)
    b = 0.0
    n = float(sw.sum())
    for _ in range(epochs):
        p = 1 / (1 + np.exp(-(x @ w + b)))
        g = (p - y) * sw
        w -= lr * (x.T @ g / n + l2 * w)
        b -= lr * float(g.sum() / n)
    return {"w": w, "b": b, "rules": rules}


def prob(m, text):
    z = m["b"] + sum(m["w"][k] * v for k, v in row(text, m["rules"]).items())
    return 1 / (1 + math.exp(-z))


def export(m, path):
    w = m["w"]
    keep = {int(k): round(float(w[k]), 4) for k in np.nonzero(np.abs(w[:DIM]) >= 1e-3)[0]}
    rw = {r["id"]: round(float(w[DIM + i]), 4) for i, r in enumerate(m["rules"])}
    out = {"version": 1, "dim": DIM, "ngrams": list(NGRAMS), "bias": round(m["b"], 4), "rules": rw, "weights": keep}
    with open(path, "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"))


def load(path, rules):
    d = json.loads(open(path, encoding="utf-8").read())
    w = np.zeros(d["dim"] + len(rules), dtype=np.float32)
    for k, v in d["weights"].items():
        w[int(k)] = v
    for i, r in enumerate(rules):
        w[d["dim"] + i] = d["rules"].get(r["id"], 0.0)
    return {"w": w, "b": d["bias"], "rules": rules}
