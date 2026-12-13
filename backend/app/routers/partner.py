import threading
import time
from collections import deque
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Response
from sqlalchemy import select

from ..db import DbSession
from ..models import Agency, ApiKey, ApiUsage, CostReference
from ..security import utcnow
from ..text import normalize_name, parse_rl
from .agencies import dhaka_today, shaped
from .ngo import hash_key, summary, today

router = APIRouter(prefix="/partner/v1", tags=["partner"])
WINDOW = 60.0
_hits: dict[int, deque] = {}
_lock = threading.Lock()


def reset_limits() -> None:
    with _lock:
        _hits.clear()


def too_many(message: str, retry: int, limit: int) -> HTTPException:
    return HTTPException(
        429,
        detail={"code": "rate_limited", "message": message},
        headers={"Retry-After": str(retry), "X-RateLimit-Limit": str(limit), "X-RateLimit-Remaining": "0"},
    )


def partner_key(
    db: DbSession, response: Response, x_api_key: Annotated[str | None, Header()] = None
) -> ApiKey:
    if not x_api_key or len(x_api_key) > 100:
        raise HTTPException(401, detail={"code": "key_required", "message": "Send your key in X-API-Key."})
    key = db.scalar(select(ApiKey).where(ApiKey.key_hash == hash_key(x_api_key)))
    if key is None or key.revoked_at is not None:
        raise HTTPException(401, detail={"code": "bad_key", "message": "This key is not valid."})
    now = time.monotonic()
    with _lock:
        hits = _hits.setdefault(key.id, deque())
        while hits and now - hits[0] >= WINDOW:
            hits.popleft()
        if len(hits) >= key.per_minute:
            raise too_many("Too many calls this minute.", int(WINDOW - (now - hits[0])) + 1, key.per_minute)
        hits.append(now)
        left = key.per_minute - len(hits)
    day = today()
    usage = db.get(ApiUsage, (key.id, day))
    if usage is None:
        usage = ApiUsage(key_id=key.id, day=day, calls=0)
        db.add(usage)
    if usage.calls >= key.per_day:
        raise too_many("The daily limit for this key is used up.", 3600, key.per_day)
    usage.calls += 1
    key.last_used_at = utcnow()
    db.commit()
    response.headers["X-RateLimit-Limit"] = str(key.per_minute)
    response.headers["X-RateLimit-Remaining"] = str(left)
    response.headers["X-Daily-Remaining"] = str(key.per_day - usage.calls)
    response.headers["Cache-Control"] = "no-store"
    return key


Partner = Annotated[ApiKey, Depends(partner_key)]

FIELDS = ("rlNo", "name", "licenceStatus", "validUntil", "validityLapsed", "canUse", "confirmedReports")


@router.get("/agencies")
def agencies(db: DbSession, key: Partner, q: str = Query(min_length=2, max_length=120)):
    rl = parse_rl(q)
    if rl:
        rows = db.scalars(select(Agency).where(Agency.rl_number == rl[0])).all()
    else:
        name = normalize_name(q)
        rows = db.scalars(
            select(Agency).where(Agency.name_search.like(f"%{name}%")).order_by(Agency.name).limit(10)
        ).all()
    out = []
    for item in shaped(db, rows, dhaka_today()):
        slim = {f: item[f] for f in FIELDS}
        slim["documentsVerified"] = item["documentsVerified"]
        slim["source"] = item["source"]
        out.append(slim)
    return {"results": out}


@router.get("/costs")
def costs(db: DbSession, key: Partner):
    rows = db.scalars(select(CostReference).order_by(CostReference.country_en)).all()
    return {
        "currency": "BDT",
        "results": [
            {"country": c.country_en, "maxCostBdt": c.max_cost_bdt, "source": c.source, "year": c.source_year}
            for c in rows
        ],
    }


@router.get("/stats")
def stats(db: DbSession, key: Partner, months: Annotated[int, Query(ge=1, le=24)] = 6):
    return summary(db, months)
