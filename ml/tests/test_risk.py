import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parents[1] / "risk"
sys.path.insert(0, str(HERE))
from features import fnv, grams, norm, vector
from rules import hits, load
from score import Scorer


@pytest.fixture(scope="module")
def scorer():
    return Scorer()


def test_hash_matches_the_browser_version():
    assert fnv("") == 2166136261
    assert fnv("ab") == 1294271946


def test_text_is_normalised():
    assert norm("৫০,০০০ টাকা!") == "0 0 টাকা"
    assert norm("URGENT Visa") == "urgent visa"
    assert " অগ" in grams("অগ্রিম")


def test_vector_is_unit_length():
    v = vector("আজই টাকা পাঠান")
    assert abs(sum(x * x for x in v.values()) - 1) < 1e-6
    assert vector("") == {}


def test_every_rule_has_bangla_and_english():
    for r in load():
        assert r["bn"] and r["en"] and r["patterns"]
        assert not any("a" <= c.lower() <= "z" for c in r["bn"])


def test_rules_catch_plain_red_flags():
    ids = {r["id"] for r in hits("আজই ৫০ হাজার টাকা বিকাশে পাঠান", load())}
    assert {"advance_fee", "mobile_money"} <= ids


@pytest.mark.parametrize("text", [
    "জরুরি ভিসা! আজই ৫০ হাজার টাকা বিকাশে পাঠান, সিট সীমিত।",
    "Come on a tourist visa, work permit later. Pay 2 lakh to my personal number.",
])
def test_obvious_scams_score_high(scorer, text):
    r = scorer.check(text)
    assert r["level"] == "high"
    assert r["reasons"] and all(x["bn"] for x in r["reasons"])


def test_a_fair_offer_scores_low(scorer):
    r = scorer.check("মালয়েশিয়ার কারখানায় শ্রমিক নিয়োগ। মোট খরচ সরকার নির্ধারিত হারে, ব্যাংকের মাধ্যমে পরিশোধ।")
    assert r["level"] == "low"
    assert r["reasons"] == []
    assert {g["id"] for g in r["good"]} >= {"safe_bank", "safe_official"}


@pytest.mark.parametrize("text", ["", "   ", None, "x" * 100000, "😀" * 50])
def test_odd_input_does_not_break(scorer, text):
    r = scorer.check(text)
    assert 0 <= r["score"] <= 100
    assert r["level"] in {"low", "medium", "high"}


def test_reported_numbers_hold():
    m = json.loads((HERE / "metrics.json").read_text(encoding="utf-8"))
    assert m["test"] >= 60
    assert m["held_out"]["combined"]["f1"] >= 0.8
    assert m["cross_val_5"]["f1"] >= 0.75


@pytest.mark.skipif(not shutil.which("node"), reason="node is not installed")
def test_browser_scorer_gives_the_same_answers(scorer):
    root = HERE.parents[1]
    texts = [line for f in sorted((HERE / "data").glob("*.txt")) for line in f.read_text(encoding="utf-8").splitlines()]
    texts += ["", "৫০,০০০ টাকা আজই!!", "Pay ১০,০০০ to 017XXXXXXXX now 😀"]
    js = (
        "const fs=require('fs'),w={};new Function('window',fs.readFileSync(process.argv[1]+'/js/risk.js','utf8'))(w);const r=w.PSRisk;"
        "r.init(JSON.parse(fs.readFileSync(process.argv[1]+'/data/risk-rules.json')),JSON.parse(fs.readFileSync(process.argv[1]+'/data/risk-model.json')));"
        "const t=JSON.parse(fs.readFileSync(0,'utf8'));"
        "process.stdout.write(JSON.stringify(t.map(x=>r.check(x))))"
    )
    out = subprocess.run(["node", "-e", js, str(root)], input=json.dumps(texts), capture_output=True, text=True, check=True)
    for t, got in zip(texts, json.loads(out.stdout)):
        want = scorer.check(t)
        assert got["level"] == want["level"], t
        assert abs(got["score"] - want["score"]) <= 1, t
        assert [r["id"] for r in got["reasons"]] == [r["id"] for r in want["reasons"]], t
