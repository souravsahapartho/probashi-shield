from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, Response
from pydantic import BaseModel, Field
from sqlalchemy import func, select

from .. import qa
from ..audit import record
from ..db import DbSession
from ..deps import AdminUser
from ..models import Report, ReportPhoto, User
from ..security import utcnow
from ..users import public
from .reports import shape

router = APIRouter(prefix="/admin", tags=["admin"])
Page = Annotated[int, Query(ge=1, le=10_000)]
Size = Annotated[int, Query(ge=1, le=50)]


class Review(BaseModel):
    decision: Literal["confirmed", "dismissed"]
    note: str | None = Field(default=None, max_length=1000)


class UserChange(BaseModel):
    active: bool


def not_found(what: str) -> HTTPException:
    return HTTPException(404, detail={"code": "not_found", "message": f"{what} not found."})


@router.get("/reports")
def list_reports(
    db: DbSession,
    admin: AdminUser,
    status: Literal["new", "confirmed", "dismissed", "all"] = "new",
    page: Page = 1,
    size: Size = 20,
):
    q = select(Report)
    if status != "all":
        q = q.where(Report.status == status)
    total = db.scalar(select(func.count()).select_from(q.subquery()))
    rows = db.scalars(q.order_by(Report.id.desc()).offset((page - 1) * size).limit(size)).all()
    counts = dict(
        db.execute(
            select(ReportPhoto.report_id, func.count())
            .where(ReportPhoto.report_id.in_([r.id for r in rows] or [0]))
            .group_by(ReportPhoto.report_id)
        ).all()
    )
    pending = db.scalar(select(func.count()).select_from(Report).where(Report.status == "new"))
    return {
        "page": page,
        "size": size,
        "total": total,
        "pending": pending,
        "results": [shape(r, counts.get(r.id, 0)) for r in rows],
    }


@router.get("/reports/{report_id}/photos/{n}")
def report_photo(report_id: int, n: int, db: DbSession, admin: AdminUser):
    photos = db.scalars(
        select(ReportPhoto).where(ReportPhoto.report_id == report_id).order_by(ReportPhoto.id)
    ).all()
    if n < 0 or n >= len(photos):
        raise not_found("Photo")
    p = photos[n]
    return Response(
        p.data,
        media_type=p.content_type,
        headers={"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"},
    )


@router.post("/reports/{report_id}/review")
def review_report(report_id: int, body: Review, db: DbSession, admin: AdminUser):
    report = db.get(Report, report_id)
    if report is None:
        raise not_found("Report")
    if report.status != "new":
        raise HTTPException(
            409,
            detail={
                "code": "already_reviewed",
                "message": "This report was already reviewed.",
                "status": report.status,
            },
        )
    report.status = body.decision
    report.reviewed_by = admin.id
    report.reviewed_at = utcnow()
    report.review_note = (body.note or "").strip() or None
    record(db, admin.id, f"report.{body.decision}", f"report:{report.id}", agency=report.agency_rl)
    db.commit()
    return shape(report)


@router.get("/users")
def list_users(
    db: DbSession,
    admin: AdminUser,
    role: Literal["worker", "agency", "admin", "ngo", "all"] = "all",
    page: Page = 1,
    size: Size = 20,
):
    q = select(User)
    if role != "all":
        q = q.where(User.role == role)
    total = db.scalar(select(func.count()).select_from(q.subquery()))
    rows = db.scalars(q.order_by(User.id.desc()).offset((page - 1) * size).limit(size)).all()
    return {
        "page": page,
        "size": size,
        "total": total,
        "results": [public(u) | {"active": u.active} for u in rows],
    }


@router.patch("/users/{user_id}")
def change_user(user_id: int, body: UserChange, db: DbSession, admin: AdminUser):
    user = db.get(User, user_id)
    if user is None:
        raise not_found("User")
    if user.id == admin.id and not body.active:
        raise HTTPException(
            422, detail={"code": "self_block", "message": "You cannot block your own account."}
        )
    if user.active != body.active:
        user.active = body.active
        record(db, admin.id, "user.unblocked" if body.active else "user.blocked", f"user:{user.id}")
        db.commit()
    return public(user) | {"active": user.active}


@router.get("/qa-data")
def qa_data(db: DbSession, admin: AdminUser):
    found = qa.find(db)
    return {"label": qa.LABEL, "counts": qa.counts(found), "items": found["items"][:200]}


@router.delete("/qa-data")
def delete_qa_data(db: DbSession, admin: AdminUser, expect: Annotated[int, Query(ge=1)]):
    found = qa.find(db)
    total = qa.counts(found)["total"]
    if total != expect:
        raise HTTPException(
            409,
            detail={
                "code": "changed",
                "message": "The test rows changed since you looked. Check the list again.",
                "total": total,
            },
        )
    removed = qa.purge(db, found)
    record(db, admin.id, "qa.purged", "qa-data", **removed)
    db.commit()
    return {"removed": removed}
