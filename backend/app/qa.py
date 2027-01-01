from sqlalchemy import delete, or_, select
from sqlalchemy.orm import Session

from .models import (
    Agency,
    AgencyClaim,
    AgencyDocument,
    ApiKey,
    ApiUsage,
    AuthSession,
    Receipt,
    Report,
    ReportPhoto,
    RiskFeedback,
    SandboxPayment,
    Scan,
    Subscription,
    TrackerStep,
    User,
)

LABEL = "QA (test)"


def has(col):
    return or_(col.contains(LABEL, autoescape=True), col.like("%QA%(test)%"))


def qa_users(db: Session) -> list[User]:
    marked = or_(has(User.name), User.email.like("qa.%@example.com"))
    return db.scalars(select(User).where(marked, User.role != "admin").order_by(User.id)).all()


def find(db: Session) -> dict:
    users = qa_users(db)
    ids = [u.id for u in users] or [0]
    reports = db.scalars(
        select(Report).where(or_(has(Report.description), has(Report.agency_text), Report.user_id.in_(ids)))
    ).all()
    receipts = db.scalars(
        select(Receipt).where(or_(has(Receipt.payee), has(Receipt.note), Receipt.user_id.in_(ids)))
    ).all()
    scans = db.scalars(select(Scan).where(or_(has(Scan.excerpt), Scan.user_id.in_(ids)))).all()
    feedback = db.scalars(select(RiskFeedback).where(has(RiskFeedback.text))).all()
    claims = db.scalars(
        select(AgencyClaim).where(or_(has(AgencyClaim.contact_name), AgencyClaim.user_id.in_(ids)))
    ).all()
    agencies = db.scalars(select(Agency).where(has(Agency.name))).all()
    steps = db.scalars(select(TrackerStep).where(TrackerStep.user_id.in_(ids))).all()
    items = (
        [("user", u.id, u.name) for u in users]
        + [("report", r.id, f"{r.agency_text}: {r.description[:80]}") for r in reports]
        + [("receipt", r.id, r.payee) for r in receipts]
        + [("scan", s.id, s.excerpt[:80]) for s in scans]
        + [("feedback", f.id, f.text[:80]) for f in feedback]
        + [("claim", c.id, f"{c.rl_no} {c.contact_name}") for c in claims]
        + [("agency", a.rl_no, a.name) for a in agencies]
    )
    return {
        "users": users,
        "reports": reports,
        "receipts": receipts,
        "scans": scans,
        "feedback": feedback,
        "claims": claims,
        "agencies": agencies,
        "steps": steps,
        "items": [{"kind": k, "id": str(i), "label": t} for k, i, t in items],
    }


def counts(found: dict) -> dict:
    keys = ("users", "reports", "receipts", "scans", "feedback", "claims", "agencies", "steps")
    c = {k: len(found[k]) for k in keys}
    c["total"] = sum(c.values())
    return c


def purge(db: Session, found: dict) -> dict:
    c = counts(found)
    uids = [u.id for u in found["users"]]
    rids = [r.id for r in found["reports"]]
    cids = [x.id for x in found["claims"]]
    if rids:
        db.execute(delete(ReportPhoto).where(ReportPhoto.report_id.in_(rids)))
        db.execute(delete(Report).where(Report.id.in_(rids)))
    if cids:
        db.execute(delete(AgencyDocument).where(AgencyDocument.claim_id.in_(cids)))
        db.execute(delete(AgencyClaim).where(AgencyClaim.id.in_(cids)))
    for model, rows in (
        (Receipt, found["receipts"]),
        (Scan, found["scans"]),
        (RiskFeedback, found["feedback"]),
    ):
        ids = [r.id for r in rows]
        if ids:
            db.execute(delete(model).where(model.id.in_(ids)))
    if uids:
        keys = [k.id for k in db.scalars(select(ApiKey).where(ApiKey.user_id.in_(uids))).all()]
        if keys:
            db.execute(delete(ApiUsage).where(ApiUsage.key_id.in_(keys)))
            db.execute(delete(ApiKey).where(ApiKey.id.in_(keys)))
        for model in (TrackerStep, AuthSession, Subscription, SandboxPayment):
            db.execute(delete(model).where(model.user_id.in_(uids)))
        db.execute(delete(User).where(User.id.in_(uids)))
    rls = [a.rl_no for a in found["agencies"]]
    if rls:
        db.execute(delete(AgencyClaim).where(AgencyClaim.rl_no.in_(rls)))
        db.execute(delete(Agency).where(Agency.rl_no.in_(rls)))
    return c
