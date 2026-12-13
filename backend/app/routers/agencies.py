from datetime import UTC, date, datetime, timedelta

from fastapi import APIRouter, Query, Response
from sqlalchemy import case, select

from ..db import DbSession
from ..models import Agency
from ..text import normalize_name, parse_rl

router = APIRouter()

DHAKA = timedelta(hours=6)


def dhaka_today() -> date:
    return (datetime.now(UTC) + DHAKA).date()


def shape(a: Agency, today: date) -> dict:
    lapsed = a.valid_until is not None and a.valid_until < today
    imported = a.imported_at if a.imported_at.tzinfo else a.imported_at.replace(tzinfo=UTC)
    return {
        "rlNo": a.rl_no,
        "name": a.name,
        "address": a.address,
        "phone": a.phone,
        "licenceStatus": a.licence_status,
        "validUntil": a.valid_until.isoformat() if a.valid_until else None,
        "validityLapsed": lapsed,
        "confirmedReports": 0,
        "canUse": a.licence_status == "active" and not lapsed,
        "source": {"name": a.source, "url": a.source_url, "importedAt": imported.isoformat()},
    }


@router.get("/agencies")
def search_agencies(
    db: DbSession,
    response: Response,
    q: str = Query("", max_length=120),
    limit: int = Query(10, ge=1, le=25),
):
    raw = q.strip()
    response.headers["Cache-Control"] = "public, max-age=60, s-maxage=300"
    if not raw:
        return {"query": raw, "by": None, "results": []}
    today = dhaka_today()
    rl = parse_rl(raw)
    if rl:
        rows = db.scalars(select(Agency).where(Agency.rl_number == rl[0])).all()
        return {"query": raw, "by": "licence", "results": [shape(a, today) for a in rows]}
    name = normalize_name(raw)
    if len(name) < 2:
        return {"query": raw, "by": "name", "results": []}
    rank = case((Agency.name_search == name, 0), (Agency.name_search.like(f"{name}%"), 1), else_=2)
    rows = db.scalars(
        select(Agency).where(Agency.name_search.like(f"%{name}%")).order_by(rank, Agency.name).limit(limit)
    ).all()
    return {"query": raw, "by": "name", "results": [shape(a, today) for a in rows]}
