import csv
import io
from typing import Literal

from fastapi import APIRouter, HTTPException, Query, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select

from ..db import DbSession
from ..deps import AdminUser
from ..models import RiskFeedback
from ..security import as_utc, utcnow

router = APIRouter(tags=["feedback"])


class NewFeedback(BaseModel):
    text: str = Field(min_length=1, max_length=20_000)
    score: int = Field(ge=0, le=100)
    level: Literal["low", "medium", "high"]
    label: Literal["scam", "safe", "unsure"]
    model_version: int = Field(ge=1, le=1000)


@router.post("/feedback", status_code=status.HTTP_201_CREATED)
def give_feedback(body: NewFeedback, db: DbSession):
    text = " ".join(body.text.split())
    if not text:
        raise HTTPException(422, detail={"code": "empty", "message": "Nothing to save."})
    row = RiskFeedback(
        created_at=utcnow(),
        text=text[:2000],
        score=body.score,
        level=body.level,
        label=body.label,
        model_version=body.model_version,
    )
    db.add(row)
    db.commit()
    return {"id": row.id}


@router.get("/admin/feedback")
def list_feedback(
    db: DbSession, admin: AdminUser, page: int = Query(1, ge=1), size: int = Query(50, ge=1, le=200)
):
    total = db.scalar(select(func.count()).select_from(RiskFeedback))
    rows = db.scalars(
        select(RiskFeedback).order_by(RiskFeedback.id.desc()).offset((page - 1) * size).limit(size)
    ).all()
    agree = db.scalar(
        select(func.count())
        .select_from(RiskFeedback)
        .where(
            ((RiskFeedback.label == "scam") & (RiskFeedback.level != "low"))
            | ((RiskFeedback.label == "safe") & (RiskFeedback.level == "low"))
        )
    )
    return {
        "total": total,
        "agree": agree,
        "items": [
            {
                "id": r.id,
                "createdAt": as_utc(r.created_at).isoformat(),
                "text": r.text,
                "score": r.score,
                "level": r.level,
                "label": r.label,
                "modelVersion": r.model_version,
            }
            for r in rows
        ],
    }


@router.get("/admin/feedback.csv")
def export_feedback(db: DbSession, admin: AdminUser):
    out = io.StringIO()
    w = csv.writer(out)
    w.writerow(["id", "created_at", "label", "score", "level", "model_version", "text"])
    for r in db.scalars(select(RiskFeedback).where(RiskFeedback.label != "unsure").order_by(RiskFeedback.id)):
        w.writerow(
            [r.id, as_utc(r.created_at).isoformat(), r.label, r.score, r.level, r.model_version, r.text]
        )
    return Response(
        "﻿" + out.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": "attachment; filename=risk-feedback.csv"},
    )
