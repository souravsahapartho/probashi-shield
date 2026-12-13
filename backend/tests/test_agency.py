import base64
from datetime import date, timedelta

import pytest

from app.importer import seed_sample
from app.models import Subscription
from app.routers import agencies, agency
from app.security import utcnow

PNG = "data:image/png;base64," + base64.b64encode(b"\x89PNG\r\n\x1a\n" + b"0" * 64).decode()
PDF = "data:application/pdf;base64," + base64.b64encode(b"%PDF-1.4\n" + b"0" * 64).decode()


@pytest.fixture
def seeded(client, session, monkeypatch):
    seed_sample(session)
    today = lambda: date(2026, 12, 13)  # noqa: E731
    monkeypatch.setattr(agencies, "dhaka_today", today)
    monkeypatch.setattr(agency, "dhaka_today", today)
    return client


def claim(client, headers, rl="RL1857", **extra):
    body = {"rl": rl, "contact_name": "Karim Hossain", **extra}
    return client.put("/api/agency/claim", json=body, headers=headers)


def ready(client, headers, rl="RL1857"):
    assert claim(client, headers, rl).status_code == 200
    r = client.post("/api/agency/documents", json={"kind": "licence", "file": PDF}, headers=headers)
    assert r.status_code == 201
    r = client.post("/api/agency/claim/submit", headers=headers)
    assert r.status_code == 200
    return r.json()


def lookup(client, q="RL1857"):
    [hit] = client.get("/api/agencies", params={"q": q}).json()["results"]
    return hit


def test_only_agency_accounts_reach_the_portal(seeded, as_role):
    assert seeded.get("/api/agency/me").status_code == 401
    assert seeded.get("/api/agency/me", headers=as_role("worker")).status_code == 403
    body = seeded.get("/api/agency/me", headers=as_role("agency")).json()
    assert body["claim"] is None
    assert body["subscription"] == {"plan": "free", "active": False, "sandbox": True}


def test_claim_needs_a_licence_from_the_list(seeded, as_role):
    a = as_role("agency")
    assert claim(seeded, a, "RL9999").json()["detail"]["code"] == "agency_not_found"
    assert claim(seeded, a, "hello").status_code == 404
    assert claim(seeded, a, office_phone="12345").json()["detail"]["code"] == "bad_phone"
    r = claim(seeded, a, "rl-১৮৫৭", office_phone="01712345678")
    assert r.status_code == 200
    assert r.json()["rlNo"] == "RL1857"
    assert r.json()["status"] == "draft"
    me = seeded.get("/api/agency/me", headers=a).json()
    assert me["agency"]["name"]
    assert me["reports"] == {"new": 0, "confirmed": 0, "dismissed": 0}


def test_documents_are_checked_and_replaced_by_kind(seeded, as_role):
    a = as_role("agency")
    assert (
        seeded.post("/api/agency/documents", json={"kind": "licence", "file": PDF}, headers=a).status_code
        == 404
    )
    claim(seeded, a)
    bad = "data:application/pdf;base64," + base64.b64encode(b"not a pdf at all").decode()
    r = seeded.post("/api/agency/documents", json={"kind": "licence", "file": bad}, headers=a)
    assert r.json()["detail"]["code"] == "bad_file"
    r = seeded.post("/api/agency/documents", json={"kind": "passport", "file": PDF}, headers=a)
    assert r.status_code == 422
    big = (
        "data:image/png;base64," + base64.b64encode(b"\x89PNG\r\n\x1a\n" + b"0" * (2 * 1024 * 1024)).decode()
    )
    r = seeded.post("/api/agency/documents", json={"kind": "office", "file": big}, headers=a)
    assert r.status_code == 422
    for f in (PNG, PDF):
        assert (
            seeded.post("/api/agency/documents", json={"kind": "licence", "file": f}, headers=a).status_code
            == 201
        )
    docs = seeded.get("/api/agency/me", headers=a).json()["documents"]
    assert [(d["kind"], d["contentType"]) for d in docs] == [("licence", "application/pdf")]
    assert seeded.delete(f"/api/agency/documents/{docs[0]['id']}", headers=a).status_code == 204
    assert seeded.get("/api/agency/me", headers=a).json()["documents"] == []


def test_submit_needs_the_licence_certificate_then_locks(seeded, as_role):
    a = as_role("agency")
    claim(seeded, a)
    seeded.post("/api/agency/documents", json={"kind": "trade", "file": PNG}, headers=a)
    r = seeded.post("/api/agency/claim/submit", headers=a)
    assert r.json()["detail"]["code"] == "licence_doc_required"
    seeded.post("/api/agency/documents", json={"kind": "licence", "file": PDF}, headers=a)
    assert seeded.post("/api/agency/claim/submit", headers=a).json()["status"] == "submitted"
    assert claim(seeded, a).json()["detail"]["code"] == "claim_locked"
    r = seeded.post("/api/agency/documents", json={"kind": "office", "file": PNG}, headers=a)
    assert r.json()["detail"]["code"] == "claim_locked"
    assert seeded.post("/api/agency/claim/submit", headers=a).status_code == 409


def test_admin_verifies_and_the_badge_shows(seeded, as_role):
    a, admin = as_role("agency"), as_role("admin")
    assert lookup(seeded)["documentsVerified"] is False
    c = ready(seeded, a)
    assert seeded.get("/api/admin/claims", headers=a).status_code == 403
    queue = seeded.get("/api/admin/claims", headers=admin).json()
    assert queue["pending"] == 1
    [item] = queue["results"]
    assert item["agency"]["rlNo"] == "RL1857"
    doc = item["documents"][0]
    r = seeded.get(f"/api/admin/claims/{c['id']}/documents/{doc['id']}", headers=admin)
    assert r.status_code == 200
    assert r.content.startswith(b"%PDF-")
    assert r.headers["cache-control"] == "private, no-store"
    assert seeded.get(f"/api/admin/claims/999/documents/{doc['id']}", headers=admin).status_code == 404
    r = seeded.post(f"/api/admin/claims/{c['id']}/review", json={"decision": "verified"}, headers=admin)
    assert r.json()["status"] == "verified"
    assert lookup(seeded)["documentsVerified"] is True
    again = seeded.post(
        f"/api/admin/claims/{c['id']}/review", json={"decision": "rejected", "note": "x"}, headers=admin
    )
    assert again.json()["detail"]["code"] == "already_reviewed"


def test_rejection_needs_a_note_and_lets_the_agency_try_again(seeded, as_role):
    a, admin = as_role("agency"), as_role("admin")
    c = ready(seeded, a)
    r = seeded.post(f"/api/admin/claims/{c['id']}/review", json={"decision": "rejected"}, headers=admin)
    assert r.json()["detail"]["code"] == "note_required"
    r = seeded.post(
        f"/api/admin/claims/{c['id']}/review",
        json={"decision": "rejected", "note": "The certificate photo is blurred."},
        headers=admin,
    )
    assert r.json()["status"] == "rejected"
    me = seeded.get("/api/agency/me", headers=a).json()
    assert me["claim"]["reviewNote"] == "The certificate photo is blurred."
    assert seeded.post("/api/agency/claim/submit", headers=a).json()["status"] == "submitted"


def test_an_inactive_licence_cannot_be_verified(seeded, as_role):
    a, admin = as_role("agency"), as_role("admin")
    c = ready(seeded, a, "RL2058")
    r = seeded.post(f"/api/admin/claims/{c['id']}/review", json={"decision": "verified"}, headers=admin)
    assert r.json()["detail"]["code"] == "licence_not_active"


def test_one_verified_account_per_licence(seeded, as_role):
    a, b, admin = as_role("agency"), as_role("agency"), as_role("admin")
    c = ready(seeded, a)
    d = ready(seeded, b)
    seeded.post(f"/api/admin/claims/{c['id']}/review", json={"decision": "verified"}, headers=admin)
    r = seeded.post(f"/api/admin/claims/{d['id']}/review", json={"decision": "verified"}, headers=admin)
    assert r.json()["detail"]["code"] == "already_claimed"
    e = as_role("agency")
    assert claim(seeded, e).json()["detail"]["code"] == "already_claimed"


def test_plans_never_include_verification(seeded):
    body = seeded.get("/api/plans").json()
    assert body["sandbox"] is True
    assert [p["id"] for p in body["plans"]] == ["free", "plus"]
    assert all("verified" not in p["features"] for p in body["plans"])
    assert "never" in body["rule"]


def test_paying_does_not_verify(seeded, as_role):
    a = as_role("agency")
    ready(seeded, a)
    r = seeded.post("/api/agency/subscription", json={"plan": "plus"}, headers=a)
    assert r.status_code == 201
    pay = r.json()["payment"]
    assert pay["sandbox"] is True
    assert pay["ref"].startswith("SBX-")
    assert pay["amountBdt"] == 1500
    assert seeded.get("/api/agency/me", headers=a).json()["claim"]["status"] == "submitted"
    assert lookup(seeded)["documentsVerified"] is False


def test_subscription_start_cancel_resume(seeded, as_role):
    a = as_role("agency")
    assert seeded.post("/api/agency/subscription", json={"plan": "gold"}, headers=a).status_code == 422
    assert seeded.delete("/api/agency/subscription", headers=a).json()["detail"]["code"] == "no_plan"
    seeded.post("/api/agency/subscription", json={"plan": "plus"}, headers=a)
    r = seeded.post("/api/agency/subscription", json={"plan": "plus"}, headers=a)
    assert r.json()["detail"]["code"] == "already_subscribed"
    sub = seeded.delete("/api/agency/subscription", headers=a).json()["subscription"]
    assert sub["active"] is True
    assert sub["cancelAtPeriodEnd"] is True
    r = seeded.post("/api/agency/subscription", json={"plan": "plus"}, headers=a).json()
    assert r["payment"] is None
    assert r["subscription"]["cancelAtPeriodEnd"] is False


def test_profile_shows_only_when_verified_and_on_plan(seeded, session, as_role):
    a, admin = as_role("agency"), as_role("admin")
    c = ready(seeded, a)
    profile = {"office_hours": "শনি থেকে বৃহস্পতি, সকাল ১০টা থেকে ৬টা", "services": "  সৌদি   আরব, কাতার "}
    assert (
        seeded.put("/api/agency/profile", json=profile, headers=a).json()["detail"]["code"] == "plan_required"
    )
    seeded.post("/api/agency/subscription", json={"plan": "plus"}, headers=a)
    saved = seeded.put("/api/agency/profile", json=profile, headers=a).json()
    assert saved["services"] == "সৌদি আরব, কাতার"
    assert lookup(seeded)["profile"] is None
    seeded.post(f"/api/admin/claims/{c['id']}/review", json={"decision": "verified"}, headers=admin)
    assert lookup(seeded)["profile"]["services"] == "সৌদি আরব, কাতার"
    sub = session.query(Subscription).one()
    sub.period_end = utcnow() - timedelta(days=1)
    session.commit()
    hit = lookup(seeded)
    assert hit["profile"] is None
    assert hit["documentsVerified"] is True


def test_monthly_sheet_is_for_plan_holders(seeded, as_role):
    a = as_role("agency")
    claim(seeded, a)
    assert seeded.get("/api/agency/report.csv", headers=a).status_code == 402
    seeded.post("/api/agency/subscription", json={"plan": "plus"}, headers=a)
    seeded.post(
        "/api/reports",
        json={"agency": "RL1857", "description": "They asked for cash with no receipt.", "consent": True},
    )
    r = seeded.get("/api/agency/report.csv", headers=a)
    assert r.status_code == 200
    lines = r.text.lstrip("﻿").splitlines()
    assert lines[0] == "month,status,reports"
    assert lines[1].endswith(",new,1")
