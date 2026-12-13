from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select

from ..db import DbSession
from ..deps import CurrentUser, OptionalUser
from ..images import ImageError, decode_photo
from ..models import Agency, Report, ReportPhoto
from ..security import as_utc, utcnow
from ..text import parse_rl

router = APIRouter(prefix="/reports", tags=["reports"])


class NewReport(BaseModel):
    agency: str = Field(min_length=2, max_length=160)
    amount_bdt: int | None = Field(default=None, ge=0, le=50_000_000)
    description: str = Field(min_length=10, max_length=2000)
    consent: bool
    photos: list[str] = Field(default_factory=list, max_length=3)

    @field_validator("agency", "description")
    @classmethod
    def strip(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 2:
            raise ValueError("too short")
        return v


def ref(report: Report) -> str:
    return f"R-{report.id:06d}"


def shape(report: Report, photos: int = 0) -> dict:
    return {
        "ref": ref(report),
        "id": report.id,
        "agency": report.agency_text,
        "agencyRl": report.agency_rl,
        "amountBdt": report.amount_bdt,
        "description": report.description,
        "status": report.status,
        "createdAt": as_utc(report.created_at).isoformat(),
        "reviewedAt": as_utc(report.reviewed_at).isoformat() if report.reviewed_at else None,
        "photos": photos,
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def create_report(body: NewReport, db: DbSession, user: OptionalUser):
    if not body.consent:
        raise HTTPException(
            422, detail={"code": "consent_required", "message": "Please tick the consent box."}
        )
    try:
        photos = [decode_photo(p) for p in body.photos]
    except ImageError as e:
        raise HTTPException(422, detail={"code": "bad_photo", "message": str(e)}) from e
    parsed = parse_rl(body.agency)
    rl = parsed[1] if parsed and db.get(Agency, parsed[1]) else None
    report = Report(
        user_id=user.id if user else None,
        agency_text=body.agency,
        agency_rl=rl,
        amount_bdt=body.amount_bdt,
        description=body.description,
        status="new",
        created_at=utcnow(),
    )
    db.add(report)
    db.flush()
    for kind, raw in photos:
        db.add(ReportPhoto(report_id=report.id, content_type=kind, size=len(raw), data=raw))
    db.commit()
    return shape(report, len(photos))


@router.get("/mine")
def my_reports(db: DbSession, user: CurrentUser):
    rows = db.scalars(
        select(Report).where(Report.user_id == user.id).order_by(Report.id.desc()).limit(50)
    ).all()
    return {"results": [shape(r) for r in rows]}
