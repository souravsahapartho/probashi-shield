from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select

from ..db import DbSession
from ..deps import CurrentUser
from ..models import Scan
from ..security import as_utc, utcnow

router = APIRouter(prefix="/scans", tags=["scans"])


class NewScan(BaseModel):
    text: str = Field(min_length=1, max_length=20_000)
    source: Literal["text", "photo"] = "text"
    risk_score: int = Field(ge=0, le=100)
    level: Literal["low", "medium", "high"]
    reasons: list[Annotated[str, Field(max_length=40)]] = Field(default_factory=list, max_length=20)


def shape(s: Scan) -> dict:
    return {
        "id": s.id,
        "createdAt": as_utc(s.created_at).isoformat(),
        "source": s.source,
        "excerpt": s.excerpt,
        "riskScore": s.risk_score,
        "level": s.level,
        "reasons": s.reasons,
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def save_scan(body: NewScan, db: DbSession, user: CurrentUser):
    text = " ".join(body.text.split())
    if not text:
        raise HTTPException(422, detail={"code": "empty", "message": "Nothing to save."})
    scan = Scan(
        user_id=user.id,
        created_at=utcnow(),
        source=body.source,
        excerpt=text[:297] + "..." if len(text) > 300 else text,
        risk_score=body.risk_score,
        level=body.level,
        reasons=body.reasons,
    )
    db.add(scan)
    db.commit()
    return shape(scan)


@router.get("")
def list_scans(
    db: DbSession,
    user: CurrentUser,
    page: Annotated[int, Query(ge=1, le=1000)] = 1,
    size: Annotated[int, Query(ge=1, le=50)] = 20,
):
    q = select(Scan).where(Scan.user_id == user.id)
    total = db.scalar(select(func.count()).select_from(q.subquery()))
    rows = db.scalars(q.order_by(Scan.id.desc()).offset((page - 1) * size).limit(size)).all()
    return {"page": page, "size": size, "total": total, "results": [shape(s) for s in rows]}


@router.delete("/{scan_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_scan(scan_id: int, db: DbSession, user: CurrentUser):
    scan = db.get(Scan, scan_id)
    if scan is None or scan.user_id != user.id:
        raise HTTPException(404, detail={"code": "not_found", "message": "Scan not found."})
    db.delete(scan)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
