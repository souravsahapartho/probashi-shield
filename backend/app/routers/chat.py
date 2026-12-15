import re
from typing import Literal

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import select

from .. import chatbot, speech
from ..config import get_settings
from ..db import DbSession
from ..models import Agency
from ..text import parse_rl
from ..throttle import Window, client_ip
from .agencies import dhaka_today, shaped

router = APIRouter(prefix="/chat", tags=["chat"])

per_ip = Window(8, 60)
overall = Window(get_settings().chat_per_minute, 60)
voice_ip = Window(6, 60)
voice_all = Window(get_settings().speak_per_minute, 60)


class Line(BaseModel):
    role: Literal["user", "bot"]
    text: str = Field(min_length=1, max_length=1500)


class Say(BaseModel):
    text: str = Field(min_length=1, max_length=3000)
    lang: Literal["bn", "en"] = "bn"


class Ask(BaseModel):
    messages: list[Line] = Field(min_length=1, max_length=12)
    page: str = Field(default="/", max_length=80, pattern=r"^/[a-z0-9\-/]*$")
    lang: Literal["bn", "en"] = "bn"


def licences(db, text: str) -> list[dict]:
    found = []
    for token in re.findall(r"(?i)\bR\s*/?\s*L[\s\-#:.]*[0-9০-৯]{1,5}\b", text)[:2]:
        rl = parse_rl(token)
        if rl:
            rows = db.scalars(select(Agency).where(Agency.rl_number == rl[0])).all()
            found += safe(shaped(db, rows, dhaka_today()))
    return found


def safe(rows: list[dict]) -> list[dict]:
    return [
        {
            k: r.get(k)
            for k in (
                "rlNo",
                "name",
                "licenceStatus",
                "validUntil",
                "confirmedReports",
                "documentsVerified",
                "source",
            )
        }
        for r in rows
    ]


@router.post("")
def chat(body: Ask, request: Request, db: DbSession):
    if body.messages[-1].role != "user":
        body.messages.append(Line(role="user", text="?"))
    ip = client_ip(request)

    def ask() -> bool:
        if per_ip.wait(ip) or overall.wait("all"):
            return False
        per_ip.add(ip)
        overall.add("all")
        return True

    history = [m.model_dump() for m in body.messages]
    agency = licences(db, body.messages[-1].text)
    return chatbot.answer(history, body.page, body.lang, agency, ask)


@router.get("/speak")
def speak_get(request: Request, t: str = "", lang: str = "bn", info: int = 0):
    body = Say(text=t[:300] or "-", lang="en" if lang == "en" else "bn")
    if info:
        try:
            speak(body, request)
        except HTTPException as e:
            return {**speech.last, "status": e.status_code}
        return speech.last
    return speak(body, request)


@router.post("/speak")
def speak(body: Say, request: Request):
    ip = client_ip(request)
    if voice_ip.wait(ip) or voice_all.wait("all"):
        raise HTTPException(429, "Too many requests")
    voice_ip.add(ip)
    voice_all.add("all")
    audio = speech.speak(body.text, body.lang)
    if not audio:
        raise HTTPException(503, "Voice is not available now")
    return Response(audio, media_type="audio/wav", headers={"Cache-Control": "no-store"})
