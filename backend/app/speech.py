import base64
import hashlib
import json
import re
import struct
import threading
import urllib.error
import urllib.request
from collections import OrderedDict

from .config import get_settings

INTERACTIONS = "https://generativelanguage.googleapis.com/v1beta/interactions"
GENERATE = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

_cache: OrderedDict[str, bytes] = OrderedDict()
_lock = threading.Lock()


def plain(text: str) -> str:
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"https?://\S+", "", text)
    text = re.sub(r"(?m)^\s*(?:[-*•]|\d+[.)]|[০-৯]+[.)])\s+", "", text)
    text = text.replace("**", "")
    return re.sub(r"\s+", " ", text).strip()[:1200]


def wav(pcm: bytes, rate: int = 24000) -> bytes:
    head = struct.pack(
        "<4sI4s4sIHHIIHH4sI",
        b"RIFF",
        36 + len(pcm),
        b"WAVE",
        b"fmt ",
        16,
        1,
        1,
        rate,
        rate * 2,
        2,
        16,
        b"data",
        len(pcm),
    )
    return head + pcm


def post(url: str, body: dict, key: str, wait: int = 40) -> dict:
    req = urllib.request.Request(
        url,
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": key},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=wait) as r:
        return json.loads(r.read().decode("utf-8"))


def by_interactions(text: str, lang: str, model: str, key: str) -> bytes | None:
    style = "calm, warm and clear, like a helpful older sibling" + (", in Bangla" if lang == "bn" else "")
    data = post(
        INTERACTIONS,
        {
            "model": model,
            "input": [
                {
                    "type": "user_input",
                    "content": [
                        {
                            "type": "text",
                            "text": text,
                            "annotations": [{"type": "speech_metadata", "style": style}],
                        }
                    ],
                }
            ],
            "response_format": {"type": "audio"},
            "generation_config": {"speech_config": [{"voice": "Kore"}]},
        },
        key,
    )
    found = None
    for step in data.get("steps") or []:
        if step.get("type") != "model_output":
            continue
        for part in step.get("content") or []:
            if part.get("type") == "audio" and part.get("data"):
                found = part["data"]
    if not found:
        return None
    audio = base64.b64decode(found)
    return audio if audio[:4] == b"RIFF" else wav(audio)


def by_generate(text: str, model: str, key: str) -> bytes | None:
    data = post(
        GENERATE.format(model=model),
        {
            "contents": [{"parts": [{"text": text}]}],
            "generationConfig": {
                "responseModalities": ["AUDIO"],
                "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": "Kore"}}},
            },
        },
        key,
    )
    for part in data["candidates"][0]["content"]["parts"]:
        inline = part.get("inlineData") or {}
        if inline.get("data"):
            audio = base64.b64decode(inline["data"])
            if audio[:4] == b"RIFF":
                return audio
            rate = re.search(r"rate=(\d+)", inline.get("mimeType", ""))
            return wav(audio, int(rate.group(1)) if rate else 24000)
    return None


last: dict = {}


def speak(text: str, lang: str) -> bytes | None:
    s = get_settings()
    text = plain(text)
    if not text or not s.gemini_api_key:
        return None
    tag = hashlib.sha256(f"{lang}:{text}".encode()).hexdigest()
    with _lock:
        if tag in _cache:
            _cache.move_to_end(tag)
            return _cache[tag]
    audio = None
    for model in dict.fromkeys([s.gemini_tts_model, "gemini-3.8-flash-tts", "gemini-3.1-flash-tts-preview"]):
        for way in (by_interactions, by_generate):
            try:
                audio = (
                    way(text, lang, model, s.gemini_api_key)
                    if way is by_interactions
                    else way(text, model, s.gemini_api_key)
                )
            except (urllib.error.URLError, TimeoutError, OSError, KeyError, IndexError, ValueError):
                audio = None
            last.update(model=model, way=way.__name__, size=len(audio or b""), head=(audio or b"")[:48].hex())
            if audio and len(audio) > 1000:
                break
        if audio and len(audio) > 1000:
            break
    if not audio or len(audio) <= 1000:
        return None
    with _lock:
        _cache[tag] = audio
        while len(_cache) > 40:
            _cache.popitem(last=False)
    return audio
