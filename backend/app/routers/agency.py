import hashlib
import secrets
from datetime import timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..audit import record
from ..db import DbSession
from ..deps import AdminUser, require_role
from ..images import ImageError, decode_document
from ..models import Agency, AgencyClaim, AgencyDocument, Report, SandboxPayment, Subscription, User
from ..security import as_utc, normalize_phone, utcnow
from ..text import parse_rl
from .agencies import dhaka_today
from .agencies import shape as agency_shape

router = APIRouter(tags=["agency"])
AgencyUser = Annotated[User, Depends(require_role("agency"))]

PLANS = {
    "free": {
        "price_bdt": 0,
        "bn": "বিনামূল্যে",
        "en": "Free",
        "features": ["claim", "documents", "badge", "report_counts"],
    },
    "plus": {
        "price_bdt": 1500,
        "bn": "প্রোফাইল প্লাস",
        "en": "Profile Plus",
        "features": ["claim", "documents", "badge", "report_counts", "profile", "monthly_csv"],
    },
}
KINDS = ("licence", "trade", "office")
EDITABLE = ("draft", "rejected")
PERIOD = timedelta(days=30)


def fail(status: int, code: str, message: str) -> HTTPException:
    return HTTPException(status, detail={"code": code, "message": message})


class ClaimIn(BaseModel):
    rl: str = Field(min_length=1, max_length=40)
    contact_name: str = Field(min_length=2, max_length=80)
    office_phone: str | None = Field(default=None, max_length=20)

    @field_validator("contact_name")
    @classmethod
    def strip(cls, v: str) -> str:
        v = " ".join(v.split())
        if len(v) < 2:
            raise ValueError("too short")
        return v


class DocumentIn(BaseModel):
    kind: Literal["licence", "trade", "office"]
    file: str = Field(min_length=20, max_length=3_000_000)


class ProfileIn(BaseModel):
    office_hours: str | None = Field(default=None, max_length=80)
    services: str | None = Field(default=None, max_length=400)


class PlanIn(BaseModel):
    plan: Literal["plus"]


class ClaimReview(BaseModel):
    decision: Literal["verified", "rejected"]
    note: str | None = Field(default=None, max_length=1000)


def active_sub(sub: Subscription | None) -> bool:
    return sub is not None and as_utc(sub.period_end) > utcnow()


def doc_shape(d: AgencyDocument) -> dict:
    return {
        "id": d.id,
        "kind": d.kind,
        "contentType": d.content_type,
        "size": d.size,
        "uploadedAt": as_utc(d.uploaded_at).isoformat(),
    }


def claim_shape(c: AgencyClaim) -> dict:
    return {
        "id": c.id,
        "rlNo": c.rl_no,
        "contactName": c.contact_name,
        "officePhone": c.office_phone,
        "status": c.status,
        "submittedAt": as_utc(c.submitted_at).isoformat() if c.submitted_at else None,
        "reviewedAt": as_utc(c.reviewed_at).isoformat() if c.reviewed_at else None,
        "reviewNote": c.review_note,
        "officeHours": c.office_hours,
        "services": c.services,
    }


def sub_shape(sub: Subscription | None) -> dict:
    if not active_sub(sub):
        return {"plan": "free", "active": False, "sandbox": True}
    return {
        "plan": sub.plan,
        "active": True,
        "sandbox": sub.sandbox,
        "startedAt": as_utc(sub.started_at).isoformat(),
        "periodEnd": as_utc(sub.period_end).isoformat(),
        "cancelAtPeriodEnd": sub.cancel_at_period_end,
    }


def my_claim(db: Session, user: User) -> AgencyClaim | None:
    return db.scalar(select(AgencyClaim).where(AgencyClaim.user_id == user.id))


def editable_claim(db: Session, user: User) -> AgencyClaim:
    claim = my_claim(db, user)
    if claim is None:
        raise fail(404, "no_claim", "Add your licence number first.")
    if claim.status not in EDITABLE:
        raise fail(409, "claim_locked", "This request is already sent for review.")
    return claim


def report_counts(db: Session, rl: str) -> dict:
    rows = db.execute(
        select(Report.status, func.count()).where(Report.agency_rl == rl).group_by(Report.status)
    ).all()
    out = {"new": 0, "confirmed": 0, "dismissed": 0}
    out.update(dict(rows))
    return out


@router.get("/plans")
def plans(response: Response):
    response.headers["Cache-Control"] = "public, max-age=300"
    return {
        "currency": "BDT",
        "sandbox": True,
        "plans": [{"id": k, **v} for k, v in PLANS.items()],
        "rule": "Verified status comes only from document review. It is never part of a paid plan.",
    }


@router.get("/agency/me")
def agency_me(db: DbSession, user: AgencyUser):
    claim = my_claim(db, user)
    sub = db.scalar(select(Subscription).where(Subscription.user_id == user.id))
    out = {"claim": None, "agency": None, "documents": [], "subscription": sub_shape(sub), "reports": None}
    if claim is None:
        return out
    agency = db.get(Agency, claim.rl_no)
    docs = db.scalars(
        select(AgencyDocument).where(AgencyDocument.claim_id == claim.id).order_by(AgencyDocument.id)
    ).all()
    out["claim"] = claim_shape(claim)
    out["agency"] = agency_shape(agency, dhaka_today()) if agency else None
    out["documents"] = [doc_shape(d) for d in docs]
    out["reports"] = report_counts(db, claim.rl_no)
    return out


@router.put("/agency/claim")
def put_claim(body: ClaimIn, db: DbSession, user: AgencyUser):
    rl = parse_rl(body.rl)
    agency = db.get(Agency, rl[1]) if rl else None
    if agency is None:
        raise fail(404, "agency_not_found", "This licence number is not in the BMET list.")
    phone = None
    if body.office_phone and body.office_phone.strip():
        phone = normalize_phone(body.office_phone)
        if phone is None:
            raise fail(422, "bad_phone", "Give a Bangladeshi mobile number.")
    taken = db.scalar(
        select(AgencyClaim).where(
            AgencyClaim.rl_no == agency.rl_no,
            AgencyClaim.status == "verified",
            AgencyClaim.user_id != user.id,
        )
    )
    if taken:
        raise fail(409, "already_claimed", "Another account already verified this licence.")
    claim = my_claim(db, user)
    if claim is None:
        claim = AgencyClaim(user_id=user.id, status="draft", created_at=utcnow())
        db.add(claim)
    elif claim.status not in EDITABLE:
        raise fail(409, "claim_locked", "This request is already sent for review.")
    if claim.rl_no and claim.rl_no != agency.rl_no:
        for d in db.scalars(select(AgencyDocument).where(AgencyDocument.claim_id == claim.id)).all():
            db.delete(d)
    claim.rl_no = agency.rl_no
    claim.contact_name = body.contact_name
    claim.office_phone = phone
    db.commit()
    return claim_shape(claim)


@router.post("/agency/documents", status_code=201)
def add_document(body: DocumentIn, db: DbSession, user: AgencyUser):
    claim = editable_claim(db, user)
    try:
        kind, raw = decode_document(body.file)
    except ImageError as e:
        raise fail(422, "bad_file", str(e)) from e
    old = db.scalar(
        select(AgencyDocument).where(AgencyDocument.claim_id == claim.id, AgencyDocument.kind == body.kind)
    )
    if old:
        db.delete(old)
    doc = AgencyDocument(
        claim_id=claim.id,
        kind=body.kind,
        content_type=kind,
        size=len(raw),
        sha256=hashlib.sha256(raw).hexdigest(),
        uploaded_at=utcnow(),
        data=raw,
    )
    db.add(doc)
    db.commit()
    return doc_shape(doc)


@router.delete("/agency/documents/{doc_id}", status_code=204)
def delete_document(doc_id: int, db: DbSession, user: AgencyUser):
    claim = editable_claim(db, user)
    doc = db.get(AgencyDocument, doc_id)
    if doc is None or doc.claim_id != claim.id:
        raise fail(404, "not_found", "Document not found.")
    db.delete(doc)
    db.commit()
    return Response(status_code=204)


@router.post("/agency/claim/submit")
def submit_claim(db: DbSession, user: AgencyUser):
    claim = editable_claim(db, user)
    kinds = set(db.scalars(select(AgencyDocument.kind).where(AgencyDocument.claim_id == claim.id)).all())
    if "licence" not in kinds:
        raise fail(422, "licence_doc_required", "Upload the licence certificate first.")
    claim.status = "submitted"
    claim.submitted_at = utcnow()
    claim.review_note = None
    record(db, user.id, "claim.submit", f"claim:{claim.id}", rl=claim.rl_no)
    db.commit()
    return claim_shape(claim)


@router.put("/agency/profile")
def put_profile(body: ProfileIn, db: DbSession, user: AgencyUser):
    claim = my_claim(db, user)
    if claim is None:
        raise fail(404, "no_claim", "Add your licence number first.")
    sub = db.scalar(select(Subscription).where(Subscription.user_id == user.id))
    if not active_sub(sub):
        raise fail(402, "plan_required", "The public profile is part of Profile Plus.")
    claim.office_hours = " ".join((body.office_hours or "").split()) or None
    claim.services = " ".join((body.services or "").split()) or None
    db.commit()
    return claim_shape(claim)


@router.post("/agency/subscription", status_code=201)
def subscribe(body: PlanIn, db: DbSession, user: AgencyUser):
    sub = db.scalar(select(Subscription).where(Subscription.user_id == user.id))
    now = utcnow()
    if active_sub(sub) and not sub.cancel_at_period_end:
        raise fail(409, "already_subscribed", "This plan is already on.")
    if active_sub(sub):
        sub.cancel_at_period_end = False
        record(db, user.id, "plan.resume", f"user:{user.id}")
        db.commit()
        return {"subscription": sub_shape(sub), "payment": None}
    price = PLANS[body.plan]["price_bdt"]
    payment = SandboxPayment(
        user_id=user.id,
        plan=body.plan,
        amount_bdt=price,
        ref="SBX-" + secrets.token_hex(6).upper(),
        created_at=now,
    )
    db.add(payment)
    if sub is None:
        sub = Subscription(user_id=user.id, sandbox=True)
        db.add(sub)
    sub.plan = body.plan
    sub.started_at = now
    sub.period_end = now + PERIOD
    sub.cancel_at_period_end = False
    record(db, user.id, "plan.start", f"user:{user.id}", plan=body.plan, sandbox=True, ref=payment.ref)
    db.commit()
    return {
        "subscription": sub_shape(sub),
        "payment": {"ref": payment.ref, "amountBdt": price, "sandbox": True},
    }


@router.delete("/agency/subscription")
def cancel(db: DbSession, user: AgencyUser):
    sub = db.scalar(select(Subscription).where(Subscription.user_id == user.id))
    if not active_sub(sub):
        raise fail(404, "no_plan", "There is no plan to stop.")
    sub.cancel_at_period_end = True
    record(db, user.id, "plan.cancel", f"user:{user.id}")
    db.commit()
    return {"subscription": sub_shape(sub)}


@router.get("/agency/report.csv")
def monthly_csv(db: DbSession, user: AgencyUser):
    claim = my_claim(db, user)
    sub = db.scalar(select(Subscription).where(Subscription.user_id == user.id))
    if claim is None or not active_sub(sub):
        raise fail(402, "plan_required", "The monthly sheet is part of Profile Plus.")
    counts: dict[tuple[str, str], int] = {}
    for at, status in db.execute(
        select(Report.created_at, Report.status).where(Report.agency_rl == claim.rl_no)
    ).all():
        key = ((as_utc(at) + timedelta(hours=6)).strftime("%Y-%m"), status)
        counts[key] = counts.get(key, 0) + 1
    rows = [(m, s, n) for (m, s), n in sorted(counts.items())]
    lines = ["month,status,reports"] + [f"{m},{s},{n}" for m, s, n in rows]
    return Response(
        "﻿" + "\n".join(lines) + "\n",
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="reports-{claim.rl_no}.csv"'},
    )


@router.get("/admin/claims")
def list_claims(
    db: DbSession,
    admin: AdminUser,
    status: Literal["submitted", "verified", "rejected", "all"] = "submitted",
    page: Annotated[int, Query(ge=1, le=10_000)] = 1,
    size: Annotated[int, Query(ge=1, le=50)] = 20,
):
    q = select(AgencyClaim).where(AgencyClaim.status != "draft")
    if status != "all":
        q = q.where(AgencyClaim.status == status)
    total = db.scalar(select(func.count()).select_from(q.subquery()))
    rows = db.scalars(q.order_by(AgencyClaim.id.desc()).offset((page - 1) * size).limit(size)).all()
    docs: dict[int, list] = {}
    for d in db.scalars(
        select(AgencyDocument).where(AgencyDocument.claim_id.in_([c.id for c in rows] or [0]))
    ).all():
        docs.setdefault(d.claim_id, []).append(doc_shape(d))
    agencies = {
        a.rl_no: a
        for a in db.scalars(select(Agency).where(Agency.rl_no.in_([c.rl_no for c in rows] or [""])))
    }
    today = dhaka_today()
    pending = db.scalar(
        select(func.count()).select_from(AgencyClaim).where(AgencyClaim.status == "submitted")
    )
    return {
        "page": page,
        "size": size,
        "total": total,
        "pending": pending,
        "results": [
            {
                **claim_shape(c),
                "agency": agency_shape(agencies[c.rl_no], today) if c.rl_no in agencies else None,
                "documents": docs.get(c.id, []),
            }
            for c in rows
        ],
    }


@router.get("/admin/claims/{claim_id}/documents/{doc_id}")
def claim_document(claim_id: int, doc_id: int, db: DbSession, admin: AdminUser):
    doc = db.get(AgencyDocument, doc_id)
    if doc is None or doc.claim_id != claim_id:
        raise fail(404, "not_found", "Document not found.")
    return Response(
        doc.data,
        media_type=doc.content_type,
        headers={"Cache-Control": "private, no-store", "Content-Disposition": "inline"},
    )


@router.post("/admin/claims/{claim_id}/review")
def review_claim(claim_id: int, body: ClaimReview, db: DbSession, admin: AdminUser):
    claim = db.get(AgencyClaim, claim_id)
    if claim is None:
        raise fail(404, "not_found", "Request not found.")
    if claim.status != "submitted":
        raise fail(409, "already_reviewed", "This request was already reviewed.")
    note = (body.note or "").strip() or None
    if body.decision == "rejected" and not note:
        raise fail(422, "note_required", "Say what is missing so the agency can fix it.")
    if body.decision == "verified":
        agency = db.get(Agency, claim.rl_no)
        if agency is None or not agency_shape(agency, dhaka_today())["canUse"]:
            raise fail(409, "licence_not_active", "The BMET list does not show this licence as active.")
        other = db.scalar(
            select(AgencyClaim).where(
                AgencyClaim.rl_no == claim.rl_no, AgencyClaim.status == "verified", AgencyClaim.id != claim.id
            )
        )
        if other:
            raise fail(409, "already_claimed", "Another account already verified this licence.")
    claim.status = body.decision
    claim.reviewed_by = admin.id
    claim.reviewed_at = utcnow()
    claim.review_note = note
    record(db, admin.id, f"claim.{body.decision}", f"claim:{claim.id}", rl=claim.rl_no)
    db.commit()
    return claim_shape(claim)
