from datetime import UTC, date, datetime, timedelta

from fastapi import APIRouter, Query, Response
from sqlalchemy import case, func, select

from ..db import DbSession
from ..models import Agency, AgencyClaim, Report, Subscription
from ..text import normalize_name, parse_rl

router = APIRouter()

DHAKA = timedelta(hours=6)


def dhaka_today() -> date:
    return (datetime.now(UTC) + DHAKA).date()


def shape(a: Agency, today: date, confirmed: int = 0) -> dict:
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
        "confirmedReports": confirmed,
        "canUse": a.licence_status == "active" and not lapsed,
        "source": {"name": a.source, "url": a.source_url, "importedAt": imported.isoformat()},
    }


def shaped(db, rows, today: date) -> list[dict]:
    rls = [a.rl_no for a in rows] or [""]
    claims = {
        c.rl_no: c
        for c in db.scalars(
            select(AgencyClaim).where(AgencyClaim.rl_no.in_(rls), AgencyClaim.status == "verified")
        ).all()
    }
    now = datetime.now(UTC)
    paid = {
        u
        for u, end in db.execute(
            select(Subscription.user_id, Subscription.period_end).where(
                Subscription.user_id.in_([c.user_id for c in claims.values()] or [0])
            )
        ).all()
        if (end if end.tzinfo else end.replace(tzinfo=UTC)) > now
    }
    counts = dict(
        db.execute(
            select(Report.agency_rl, func.count())
            .where(Report.status == "confirmed", Report.agency_rl.in_([a.rl_no for a in rows] or [""]))
            .group_by(Report.agency_rl)
        ).all()
    )
    out = []
    for a in rows:
        item = shape(a, today, counts.get(a.rl_no, 0))
        c = claims.get(a.rl_no)
        item["documentsVerified"] = c is not None
        item["profile"] = (
            {"officeHours": c.office_hours, "services": c.services}
            if c is not None and c.user_id in paid and (c.office_hours or c.services)
            else None
        )
        out.append(item)
    return out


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
        return {"query": raw, "by": "licence", "results": shaped(db, rows, today)}
    name = normalize_name(raw)
    if len(name) < 2:
        return {"query": raw, "by": "name", "results": []}
    rank = case((Agency.name_search == name, 0), (Agency.name_search.like(f"{name}%"), 1), else_=2)
    rows = db.scalars(
        select(Agency).where(Agency.name_search.like(f"%{name}%")).order_by(rank, Agency.name).limit(limit)
    ).all()
    return {"query": raw, "by": "name", "results": shaped(db, rows, today)}
