from typing import Annotated, Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field

from .. import explainer
from ..config import get_settings
from ..throttle import Window, client_ip

router = APIRouter(prefix="/explain", tags=["explain"])

per_ip = Window(10, 60)
overall = Window(get_settings().explain_per_minute, 60)

Rule = Annotated[str, Field(pattern=r"^[a-z_]{1,40}$")]


class Ask(BaseModel):
    score: int = Field(ge=0, le=100)
    level: Literal["low", "medium", "high"]
    reasons: list[Rule] = Field(default_factory=list, max_length=6)
    good: list[Rule] = Field(default_factory=list, max_length=6)
    lang: Literal["bn", "en"] = "bn"


@router.post("")
def explain(body: Ask, request: Request):
    ip = client_ip(request)

    def ask() -> bool:
        if per_ip.wait(ip) or overall.wait("all"):
            return False
        per_ip.add(ip)
        overall.add("all")
        return True

    text = explainer.explain(body.score, body.level, body.reasons, body.good, body.lang, ask)
    if text:
        return {"text": text, "source": "gemini", "model": get_settings().gemini_model}
    return {"text": None, "source": "template"}
