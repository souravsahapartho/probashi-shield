import json

import pytest

from app import explainer
from app.config import get_settings

ASK = {"score": 82, "level": "high", "reasons": ["advance_fee"], "good": [], "lang": "bn"}


@pytest.fixture
def keyed(monkeypatch):
    monkeypatch.setattr(get_settings(), "gemini_api_key", "test-key")
    sent = []

    def fake(text):
        sent.append(text)
        return "এই প্রস্তাবে ঝুঁকি বেশি, কারণ কাজ নিশ্চিত হওয়ার আগেই টাকা চাওয়া হচ্ছে। টাকা পাঠাবেন না, আগে এজেন্টের লাইসেন্স দেখুন।"

    monkeypatch.setattr(explainer, "call_gemini", fake)
    return sent


def test_without_a_key_the_template_is_used(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "gemini_api_key", "")
    r = client.post("/api/explain", json=ASK)
    assert r.status_code == 200
    assert r.json() == {"text": None, "source": "template"}


def test_with_a_key_the_model_text_comes_back(client, keyed):
    r = client.post("/api/explain", json=ASK)
    body = r.json()
    assert body["source"] == "gemini"
    assert "টাকা" in body["text"]
    assert "কাজ পাওয়ার আগেই টাকা চাওয়া হচ্ছে" in keyed[0]
    assert "82" not in keyed[0]


def test_the_offer_text_never_reaches_the_model(client, keyed):
    r = client.post("/api/explain", json={**ASK, "text": "রহিম ভাই ০১৭১১০০০০০০ নম্বরে ৫ লাখ টাকা দিন"})
    assert r.status_code == 200
    assert "রহিম" not in keyed[0]
    assert "০১৭১১" not in keyed[0]


def test_same_result_is_answered_from_cache(client, keyed):
    client.post("/api/explain", json=ASK)
    client.post("/api/explain", json=ASK)
    assert len(keyed) == 1


def test_unknown_reason_ids_are_dropped(client, keyed):
    client.post("/api/explain", json={**ASK, "reasons": ["advance_fee", "made_up_rule"]})
    assert "made_up_rule" not in keyed[0]


def test_bad_ids_are_refused(client, keyed):
    r = client.post("/api/explain", json={**ASK, "reasons": ["DROP TABLE"]})
    assert r.status_code == 422


@pytest.mark.parametrize(
    "out",
    [
        "This is English text only and not Bangla at all.",
        "এজেন্টকে ৫০০০০ টাকা দিন।",
        "এই অফারের ঝুঁকির score অনেক বেশি, টাকা পাঠাবেন না।",
        "টাকা পাঠাবেন না। এই চাকри পাওয়ার অনেক ঝুঁকি আছে।",
        "আরও জানতে https://example.com দেখুন।",
        "",
        "ক" * 800,
    ],
)
def test_answers_that_break_the_rules_fall_back(client, monkeypatch, out):
    monkeypatch.setattr(get_settings(), "gemini_api_key", "test-key")
    monkeypatch.setattr(explainer, "call_gemini", lambda t: out)
    assert client.post("/api/explain", json=ASK).json()["source"] == "template"


def test_any_number_in_the_answer_falls_back(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "gemini_api_key", "test-key")
    monkeypatch.setattr(explainer, "call_gemini", lambda t: "ঝুঁকির স্কোর ৮২, তাই সাবধান থাকুন।")
    assert client.post("/api/explain", json=ASK).json()["source"] == "template"


def test_bangla_prompt_asks_for_no_english():
    text = explainer.prompt(82, "high", ["advance_fee"], [], "bn")
    assert "Use no English words" in text and "82" not in text
    assert "Use no English words" not in explainer.prompt(82, "high", ["advance_fee"], [], "en")


def test_plain_bangla_with_punctuation_is_kept(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "gemini_api_key", "test-key")
    said = "সাবধান! কাজ পাওয়ার আগেই টাকা চাওয়া হচ্ছে, তাই আগে লাইসেন্স দেখুন।"
    monkeypatch.setattr(explainer, "call_gemini", lambda t: said)
    body = client.post("/api/explain", json=ASK).json()
    assert body["source"] == "gemini" and body["text"] == said


def test_prompt_keeps_the_talk_on_the_offer():
    assert "present tense" in explainer.prompt(10, "low", [], ["bank_payment"], "bn")


def test_a_failing_api_falls_back(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "gemini_api_key", "test-key")

    def boom(t):
        raise TimeoutError

    monkeypatch.setattr(explainer, "call_gemini", boom)
    assert client.post("/api/explain", json=ASK).json() == {"text": None, "source": "template"}


def test_too_many_asks_fall_back_without_calling(client, keyed):
    for score in range(10):
        client.post("/api/explain", json={**ASK, "score": score})
    r = client.post("/api/explain", json={**ASK, "score": 50})
    assert r.json()["source"] == "template"
    assert len(keyed) == 10


def test_request_body_shape(monkeypatch):
    seen = {}

    class Reply:
        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

        def read(self):
            return json.dumps({"candidates": [{"content": {"parts": [{"text": "ঠিক আছে"}]}}]}).encode()

    def fake_open(req, timeout):
        seen["url"] = req.full_url
        seen["key"] = req.get_header("X-goog-api-key")
        seen["body"] = json.loads(req.data)
        return Reply()

    monkeypatch.setattr(get_settings(), "gemini_api_key", "k1")
    monkeypatch.setattr(explainer.urllib.request, "urlopen", fake_open)
    assert explainer.call_gemini("hi") == "ঠিক আছে"
    assert seen["url"].endswith(f"/models/{get_settings().gemini_model}:generateContent")
    assert seen["key"] == "k1"
    assert seen["body"]["contents"][0]["parts"][0]["text"] == "hi"
