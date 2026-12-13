from fastapi import APIRouter, Response
from sqlalchemy import func, select

from ..db import DbSession
from ..models import Agency, AgencyClaim, Receipt, Report, Scan, TrackerStep, User
from .ngo import hide

router = APIRouter(tags=["impact"])


def count(db, model, *where) -> int:
    return db.scalar(select(func.count()).select_from(model).where(*where)) or 0


@router.get("/impact")
def impact(db: DbSession, response: Response):
    response.headers["Cache-Control"] = "public, max-age=60, s-maxage=120"
    return {
        "k": 5,
        "workers": hide(count(db, User, User.role == "worker")),
        "scans": hide(count(db, Scan)),
        "highRiskScans": hide(count(db, Scan, Scan.level == "high")),
        "reports": hide(count(db, Report)),
        "reportsReviewed": hide(count(db, Report, Report.status != "new")),
        "receipts": hide(count(db, Receipt)),
        "stepsDone": hide(count(db, TrackerStep)),
        "agenciesListed": count(db, Agency),
        "agenciesVerified": count(db, AgencyClaim, AgencyClaim.status == "verified"),
    }
