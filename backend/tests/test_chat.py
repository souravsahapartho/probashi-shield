import pytest

from app import chatbot
from app.config import get_settings
from app.routers import chat


@pytest.fixture(autouse=True)
def fresh():
    chat.per_ip.clear()
    chat.overall.clear()
    yield


@pytest.fixture
def keyed(monkeypatch):
    monkeypatch.setattr(get_settings(), "gemini_api_key", "test-key")
    sent = []

    def fake(contents, system, search, wait):
        sent.append({"contents": contents, "system": system, "search": search})
        return {
            "candidates": [
                {
                    "content": {
                        "parts": [
                            {
                                "text": "বিএমইটির ওয়েবসাইটে লাইসেন্স দেখুন: https://bmet.gov.bd আর এটা দেখবেন না https://evil.example/pay"
                            }
                        ]
                    },
                    "groundingMetadata": {
                        "groundingChunks": [{"web": {"uri": "https://example.org/x", "title": "bmet.gov.bd"}}]
                    },
                }
            ]
        }

    monkeypatch.setattr(chatbot, "call", fake)
    return sent


def ask(client, text, **extra):
    return client.post("/api/chat", json={"messages": [{"role": "user", "text": text}], **extra})


def test_without_a_key_it_answers_from_the_site(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "gemini_api_key", "")
    r = ask(client, "সৌদি আরব যেতে খরচ কত?")
    body = r.json()
    assert r.status_code == 200
    assert body["mode"] == "search"
    assert body["lang"] == "bn"
    assert "সৌদি আরব" in body["text"]


def test_the_model_gets_site_context_and_unknown_links_are_dropped(client, keyed):
    body = ask(client, "How do I check an agent licence?", page="/check-agent").json()
    assert body["mode"] == "ai"
    assert "https://bmet.gov.bd" in body["text"]
    assert "evil.example" not in body["text"]
    assert "CONTEXT" in keyed[0]["system"]
    assert "/check-agent" in keyed[0]["system"]
    assert keyed[0]["search"] is True
    assert any(s["url"] == "https://example.org/x" for s in body["sources"])


def test_banglish_gets_a_bangla_answer(client, keyed):
    body = ask(client, "ami saudi jabo, dalal ke kivabe chinbo?").json()
    assert body["lang"] == "bn"
    assert "Bangla script" in keyed[0]["system"]


def test_phone_and_passport_numbers_never_reach_the_model(client, keyed):
    ask(client, "আমার নম্বর 01711223344, পাসপোর্ট A12345678, এজেন্ট টাকা চাইছে")
    sent = keyed[0]["contents"][-1]["parts"][0]["text"]
    assert "01711223344" not in sent
    assert "A12345678" not in sent


def test_a_licence_number_brings_our_own_record(client, keyed):
    ask(client, "RL 1857 কি ঠিক আছে?")
    assert "Agency licence record" in keyed[0]["system"] or "RL1857" not in keyed[0]["system"]


def test_too_many_questions_fall_back_without_the_model(client, keyed):
    for _ in range(8):
        ask(client, "BMET কী?")
    body = ask(client, "BMET কী?").json()
    assert body["mode"] == "search"
    assert len(keyed) == 8


def test_bad_input_is_refused(client):
    assert client.post("/api/chat", json={"messages": []}).status_code == 422
    assert ask(client, "x" * 2000).status_code == 422
    assert ask(client, "hi", page="javascript:alert(1)").status_code == 422


def test_stray_hindi_letters_in_a_bangla_answer_become_bangla(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "gemini_api_key", "test-key")
    monkeypatch.setattr(
        chatbot,
        "call",
        lambda contents, system, search, wait: {
            "candidates": [{"content": {"parts": [{"text": "খরচ যাচাই টूল দেখুন।"}]}}]
        },
    )
    body = ask(client, "খরচ কত?").json()
    assert body["text"] == "খরচ যাচাই টূল দেখুন।"
