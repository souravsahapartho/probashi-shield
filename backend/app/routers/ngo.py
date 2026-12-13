import hashlib
import secrets
from collections import Counter
from datetime import UTC, date, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..audit import record
from ..db import DbSession
from ..deps import require_role
from ..models import Agency, ApiKey, ApiUsage, Receipt, Report, Scan, User
from ..security import as_utc, utcnow

router = APIRouter(tags=["ngo"])
NgoUser = Annotated[User, Depends(require_role("ngo", "admin"))]
K = 5
MAX_KEYS = 5
DHAKA = timedelta(hours=6)


def hide(n: int) -> int | None:
    return None if 0 < n < K else n


def month_of(at: datetime) -> str:
    return (as_utc(at) + DHAKA).strftime("%Y-%m")


def months_back(n: int) -> list[str]:
    now = datetime.now(UTC) + DHAKA
    y, m = now.year, now.month
    out = []
    for _ in range(n):
        out.append(f"{y:04d}-{m:02d}")
        y, m = (y, m - 1) if m > 1 else (y - 1, 12)
    return out[::-1]


def table(rows, keys: list[str], months: list[str]) -> list[dict]:
    grid = {m: Counter() for m in months}
    for at, key in rows:
        mo = month_of(at)
        if mo in grid:
            grid[mo][key] += 1
    return [{"month": m, **{k: hide(grid[m][k]) for k in keys}} for m in months]


def summary(db: Session, months: int) -> dict:
    span = months_back(months)
    start = datetime.strptime(span[0] + "-01", "%Y-%m-%d").replace(tzinfo=UTC) - DHAKA
    reports = db.execute(select(Report.created_at, Report.status).where(Report.created_at >= start)).all()
    scans = db.execute(
        select(Scan.created_at, Scan.level, Scan.reasons).where(Scan.created_at >= start)
    ).all()
    reasons = Counter(r for _, _, rs in scans for r in (rs or []) if isinstance(r, str))
    pay = db.execute(select(Receipt.method, Receipt.has_receipt).where(Receipt.created_at >= start)).all()
    methods = Counter(m for m, _ in pay)
    status_of = dict(db.execute(select(Agency.rl_no, Agency.licence_status)).all())
    confirmed = Counter(
        status_of.get(rl, "unmatched") if rl else "unmatched"
        for (rl,) in db.execute(
            select(Report.agency_rl).where(Report.status == "confirmed", Report.created_at >= start)
        ).all()
    )
    workers = db.scalar(select(func.count()).select_from(User).where(User.role == "worker"))
    out = {
        "k": K,
        "months": span,
        "totals": {
            "workers": hide(workers),
            "reports": hide(len(reports)),
            "confirmed": hide(sum(1 for _, s in reports if s == "confirmed")),
            "scans": hide(len(scans)),
            "highRiskScans": hide(sum(1 for _, lv, _ in scans if lv == "high")),
            "payments": hide(len(pay)),
            "paymentsWithoutReceipt": hide(sum(1 for _, r in pay if not r)),
        },
        "reportsByMonth": table(reports, ["new", "confirmed", "dismissed"], span),
        "scansByMonth": table([(a, lv) for a, lv, _ in scans], ["low", "medium", "high"], span),
        "topReasons": [{"id": r, "count": hide(n)} for r, n in reasons.most_common(8)],
        "paymentMethods": [{"method": m, "count": hide(n)} for m, n in sorted(methods.items())],
        "confirmedByLicence": [{"licence": s, "count": hide(n)} for s, n in sorted(confirmed.items())],
    }
    out["hiddenCells"] = count_hidden(out)
    return out


def count_hidden(node) -> int:
    if isinstance(node, dict):
        return sum(count_hidden(v) if k != "k" else 0 for k, v in node.items())
    if isinstance(node, list):
        return sum(count_hidden(v) for v in node)
    return 1 if node is None else 0


def flat(s: dict) -> list[tuple[str, str, str, str]]:
    rows = [("totals", "", k, v) for k, v in s["totals"].items()]
    for name in ("reportsByMonth", "scansByMonth"):
        for row in s[name]:
            rows += [(name, row["month"], k, v) for k, v in row.items() if k != "month"]
    rows += [("topReasons", "", r["id"], r["count"]) for r in s["topReasons"]]
    rows += [("paymentMethods", "", r["method"], r["count"]) for r in s["paymentMethods"]]
    rows += [("confirmedByLicence", "", r["licence"], r["count"]) for r in s["confirmedByLicence"]]
    return [(a, b, c, f"<{K}" if v is None else str(v)) for a, b, c, v in rows]


Months = Annotated[int, Query(ge=1, le=24)]


@router.get("/ngo/summary")
def ngo_summary(db: DbSession, user: NgoUser, response: Response, months: Months = 6):
    response.headers["Cache-Control"] = "private, max-age=60"
    return summary(db, months)


@router.get("/ngo/summary.csv")
def ngo_csv(db: DbSession, user: NgoUser, months: Months = 6):
    rows = flat(summary(db, months))
    lines = ["section,month,item,count"] + [",".join(r) for r in rows]
    return Response(
        "﻿" + "\n".join(lines) + "\n",
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="probashi-shield-summary.csv"'},
    )


class NewKey(BaseModel):
    name: str = Field(min_length=2, max_length=80)


def key_shape(k: ApiKey, used_today: int = 0) -> dict:
    return {
        "id": k.id,
        "name": k.name,
        "prefix": k.prefix,
        "perMinute": k.per_minute,
        "perDay": k.per_day,
        "usedToday": used_today,
        "createdAt": as_utc(k.created_at).isoformat(),
        "lastUsedAt": as_utc(k.last_used_at).isoformat() if k.last_used_at else None,
        "revoked": k.revoked_at is not None,
    }


def hash_key(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()


def today() -> date:
    return (datetime.now(UTC) + DHAKA).date()


@router.get("/ngo/keys")
def list_keys(db: DbSession, user: NgoUser):
    keys = db.scalars(select(ApiKey).where(ApiKey.user_id == user.id).order_by(ApiKey.id.desc())).all()
    used = dict(
        db.execute(
            select(ApiUsage.key_id, ApiUsage.calls).where(
                ApiUsage.day == today(), ApiUsage.key_id.in_([k.id for k in keys] or [0])
            )
        ).all()
    )
    return {"results": [key_shape(k, used.get(k.id, 0)) for k in keys]}


@router.post("/ngo/keys", status_code=201)
def make_key(body: NewKey, db: DbSession, user: NgoUser):
    live = db.scalar(
        select(func.count()).select_from(ApiKey).where(ApiKey.user_id == user.id, ApiKey.revoked_at.is_(None))
    )
    if live >= MAX_KEYS:
        raise HTTPException(409, detail={"code": "too_many_keys", "message": "Revoke an old key first."})
    prefix = secrets.token_hex(4)
    raw = f"ps_{prefix}_{secrets.token_urlsafe(24)}"
    key = ApiKey(
        user_id=user.id,
        name=" ".join(body.name.split()),
        prefix=prefix,
        key_hash=hash_key(raw),
        per_minute=60,
        per_day=1000,
        created_at=utcnow(),
    )
    db.add(key)
    db.flush()
    record(db, user.id, "key.create", f"key:{key.id}", prefix=prefix)
    db.commit()
    return {**key_shape(key), "key": raw}


@router.delete("/ngo/keys/{key_id}", status_code=204)
def revoke_key(key_id: int, db: DbSession, user: NgoUser):
    key = db.get(ApiKey, key_id)
    if key is None or key.user_id != user.id:
        raise HTTPException(404, detail={"code": "not_found", "message": "Key not found."})
    if key.revoked_at is None:
        key.revoked_at = utcnow()
        record(db, user.id, "key.revoke", f"key:{key.id}")
        db.commit()
    return Response(status_code=204)
