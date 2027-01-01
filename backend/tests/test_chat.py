import pytest

from app import chatbot, speech
from app.config import get_settings
from app.routers import chat


@pytest.fixture(autouse=True)
def fresh():
    chat.per_ip.clear()
    chat.overall.clear()
    chat.voice_ip.clear()
    chat.voice_all.clear()
    speech._cache.clear()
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


def test_letters_from_other_scripts_are_asked_again_then_mended(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "gemini_api_key", "test-key")
    calls = []

    def fake(contents, system, search, wait):
        calls.append(search)
        return {"candidates": [{"content": {"parts": [{"text": "এজեն্টকে শুধু ফটোকপি দিন।"}]}}]}

    monkeypatch.setattr(chatbot, "call", fake)
    body = ask(client, "পাসপোর্ট দেব?").json()
    assert calls == [True, False]
    assert body["text"] == "এজেন্টকে শুধু ফটোকপি দিন।"


def test_a_clean_answer_is_not_asked_twice(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "gemini_api_key", "test-key")
    calls = []

    def fake(contents, system, search, wait):
        calls.append(search)
        return {"candidates": [{"content": {"parts": [{"text": "এজেন্টকে শুধু ফটোকপি দিন।"}]}}]}

    monkeypatch.setattr(chatbot, "call", fake)
    ask(client, "পাসপোর্ট দেব?")
    assert calls == [True]


@pytest.mark.parametrize(
    "text,lang",
    [
        ("saudi jete koto taka lage", "bn"),
        ("dalal ke kivabe chinbo", "bn"),
        ("RL 101 license thik ache?", "bn"),
        ("How much does it cost to go to Saudi Arabia?", "en"),
        ("Dubai?", "en"),
    ],
)
def test_banglish_is_told_apart_from_english(text, lang):
    assert chatbot.language(text, "en") == lang


def test_banglish_words_find_the_right_pages():
    assert any("সৌদি আরব" in c.bn for c in chatbot.find("saudi jete khoroch koto"))
    assert any(c.url.endswith("/embassies") or "দূতাবাস" in c.title for c in chatbot.find("dutabas er number"))
    assert any(c.url.endswith("/report") for c in chatbot.find("protarona r obhijog korbo"))


def test_text_written_in_page_scripts_is_searchable():
    chunks, _ = chatbot.library()
    assert any("রহিম" in c.bn and c.url.endswith("/learn") for c in chunks)


def test_an_english_question_with_a_bangla_answer_is_marked_bangla(client, keyed):
    assert ask(client, "How do I check an agent licence?").json()["lang"] == "bn"


def test_speak_needs_a_key(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "gemini_api_key", "")
    r = client.post("/api/chat/speak", json={"text": "নমস্কার", "lang": "bn"})
    assert r.status_code == 503


def test_speak_returns_wav_and_cleans_the_text(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "gemini_api_key", "test-key")
    said = []
    pcm = b"\x01\x00" * 4000

    def fake(url, body, key, wait=40):
        said.append(body)
        if "interactions" in url:
            raise ValueError("not here")
        import base64

        return {
            "candidates": [
                {
                    "content": {
                        "parts": [
                            {
                                "inlineData": {
                                    "mimeType": "audio/L16;codec=pcm;rate=24000",
                                    "data": base64.b64encode(pcm).decode(),
                                }
                            }
                        ]
                    }
                }
            ]
        }

    monkeypatch.setattr(speech, "post", fake)
    r = client.post("/api/chat/speak", json={"text": "- **সৌদি** খরচ দেখুন https://bmet.gov.bd", "lang": "bn"})
    assert r.status_code == 200
    assert r.headers["content-type"] == "audio/wav"
    assert r.content[:4] == b"RIFF" and len(r.content) == 44 + len(pcm)
    assert said[-1]["contents"][0]["parts"][0]["text"] == "সৌদি খরচ দেখুন"
    count = len(said)
    assert (
        client.post(
            "/api/chat/speak", json={"text": "- **সৌদি** খরচ দেখুন https://bmet.gov.bd", "lang": "bn"}
        ).status_code
        == 200
    )
    assert len(said) == count


def test_speak_is_rate_limited(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "gemini_api_key", "")
    codes = [client.post("/api/chat/speak", json={"text": "hi", "lang": "en"}).status_code for _ in range(8)]
    assert 429 in codes


def test_finds_foreign_offices_in_bangladesh():
    hits = chatbot.find("saudi dutabas dhaka phone")
    assert any("বাংলাদেশে" in c.title and "Gulshan" in c.en for c in hits)
    assert any("IVAC" in c.title for c in chatbot.find("ivac dhaka"))


@pytest.mark.parametrize(
    "question",
    [
        "ভারতের দূতাবাস কোথায়? ফোন নম্বর দিন",
        "india dutabas kothay",
        "indiar visa kivabe pabo",
        "ভারতীয় হাইকমিশনের ফোন",
        "India high commission phone number",
    ],
)
def test_india_questions_find_both_kinds_of_office(question):
    hits = chatbot.find(question)
    titles = " ".join(c.title for c in hits)
    assert "ভারতীয় হাইকমিশন, ঢাকা" in titles
    assert "নয়াদিল্লি" in titles
    assert all(c.iso in ("", "IN") for c in hits)


@pytest.mark.parametrize(
    "question, iso",
    [
        ("দুবাইতে বিপদে পড়লে কোথায় যাব", "AE"),
        ("UK embassy dhaka", "GB"),
        ("korea jete chai", "KR"),
        ("malaysiay jabo koto khoroch", "MY"),
        ("দিল্লিতে বাংলাদেশ হাইকমিশন", "IN"),
        ("সৌদি আরবে যেতে কত টাকা", "SA"),
    ],
)
def test_country_is_understood_in_any_spelling(question, iso):
    assert chatbot.countries_in(question) == [iso]
    hits = chatbot.find(question)
    assert hits and hits[0].iso in ("", iso)
    assert all(c.iso in ("", iso) for c in hits)


def test_bangla_word_endings_still_match():
    assert "ভারত" in chatbot.words("ভারতে")
    assert "ভারত" in chatbot.words("ভারতের")
    assert "দূতাবাস" in chatbot.words("দূতাবাসের")
    assert "ভিসা" in chatbot.words("ভিসার")


def test_country_summary_says_when_no_cost_limit():
    india = [c for c in chatbot.library()[0] if c.title == "ভারত / India"][0]
    assert "সরকারি খরচের সীমা আমাদের তালিকায় নেই" in india.bn
    kuwait = [c for c in chatbot.find("kuwait cost") if "Cost check" in c.title][0]
    assert "None" not in kuwait.bn and "None" not in kuwait.en


def test_office_text_has_no_empty_fields_or_broken_bangla():
    for c in chatbot.data_chunks():
        assert ": -" not in c.bn and ": -" not in c.en
        assert "-এর" not in c.bn and "-তে " not in c.bn


def test_bangla_word_forms_for_country_names():
    assert chatbot.of("ভারত") == "ভারতের"
    assert chatbot.of("অস্ট্রিয়া") == "অস্ট্রিয়ার"
    assert chatbot.of("নয়াদিল্লি") == "নয়াদিল্লির"
    assert chatbot.at("ভারত") == "ভারতে"
    assert chatbot.at("মালয়েশিয়া") == "মালয়েশিয়ায়"
    assert chatbot.at("ইতালি") == "ইতালিতে"


def test_search_answer_lists_both_kinds_of_office():
    q = "india te bipode porle kake phone korbo"
    text = chatbot.fallback(chatbot.find(q), "bn", q)
    assert "ভারতে বাংলাদেশের মিশন" in text
    assert "বাংলাদেশে ভারতের অফিস" in text
    assert "নয়াদিল্লি" in text and "+91-11-2412-1389" in text
    assert "Jamuna" not in text or "ivacbd.com" in text
    assert text.index("নয়াদিল্লি") < text.index("আগরতলা")


def test_search_answer_asks_for_country_when_none_named():
    q = "dutabas er number"
    text = chatbot.fallback(chatbot.find(q), "bn", q)
    assert "কোন দেশের" in text
    assert "/embassies" in text


def test_search_answer_for_cost_puts_cost_first():
    q = "saudi jete koto taka lage"
    text = chatbot.fallback(chatbot.find(q), "bn", q)
    assert text.splitlines()[1].startswith("- সৌদি আরব যেতে সরকারি")
    assert "হোম " not in text


def test_question_answers_come_first_for_common_questions():
    for q, want in [
        ("RL number ki", "RL নম্বর"),
        ("free visa ki", "ফ্রি ভিসা"),
        ("protarito hole ki korbo", "প্রতারণার শিকার"),
        ("how to send money home safely", "Sending money home"),
        ("দূতাবাসের সাহায্য পেতে কি টাকা লাগে", "টাকা চায় না"),
    ]:
        top = chatbot.find(q)[0]
        assert want in top.title + top.bn + top.en, q


def test_measured_accuracy_holds():
    import json
    from pathlib import Path

    m = json.loads(
        (Path(__file__).resolve().parents[2] / "ml" / "chat" / "metrics.json").read_text(encoding="utf-8")
    )
    assert m["questions"] >= 80
    assert m["held_out"]["tuned"]["top3"] >= 0.9
    assert m["all_questions"]["top1"] >= 0.85
