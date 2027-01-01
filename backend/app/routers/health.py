from datetime import UTC

from fastapi import APIRouter, Response
from sqlalchemy import func, select

from ..db import DbSession
from ..models import Agency, ImportRun

router = APIRouter()


@router.api_route("/health", methods=["GET", "HEAD"])
def health(db: DbSession, response: Response):
    response.headers["Cache-Control"] = "public, max-age=30, s-maxage=60"
    total = db.scalar(select(func.count()).select_from(Agency)) or 0
    active = db.scalar(select(func.count()).select_from(Agency).where(Agency.licence_status == "active")) or 0
    last = db.scalars(select(ImportRun).order_by(ImportRun.read_at.desc()).limit(1)).first()
    return {
        "ok": True,
        "database": db.get_bind().dialect.name,
        "agencies": total,
        "active": active,
        "lastImport": None
        if last is None
        else {
            "source": last.source,
            "readAt": (last.read_at if last.read_at.tzinfo else last.read_at.replace(tzinfo=UTC)).isoformat(),
            "rows": last.rows_saved,
            "sample": last.is_sample,
        },
    }
