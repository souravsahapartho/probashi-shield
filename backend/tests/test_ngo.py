from datetime import date

import pytest

from app.importer import seed_sample
from app.models import Receipt, Report, Scan
from app.security import utcnow


@pytest.fixture
def data(client, session, as_role):
    seed_sample(session)
    worker = as_role("worker")
    uid = 1
    now = utcnow()
    for _ in range(7):
        session.add(Report(user_id=uid, agency_text="x", description="d", status="new", created_at=now))
    for _ in range(2):
        session.add(
            Report(
                user_id=uid,
                agency_text="x",
                agency_rl="RL1857",
                description="d",
                status="confirmed",
                created_at=now,
            )
        )
    for _ in range(6):
        session.add(
            Scan(
                user_id=uid,
                created_at=now,
                source="text",
                excerpt="e",
                risk_score=80,
                level="high",
                reasons=["advance_fee"],
            )
        )
    session.add(
        Receipt(
            user_id=uid,
            paid_on=date(2026, 12, 1),
            payee="p",
            amount_bdt=100,
            purpose="fee",
            method="cash",
            has_receipt=False,
            created_at=now,
        )
    )
    session.commit()
    return worker


def test_only_ngo_and_admin(client, data, as_role):
    assert client.get("/api/ngo/summary").status_code == 401
    assert client.get("/api/ngo/summary", headers=data).status_code == 403
    assert client.get("/api/ngo/summary", headers=as_role("agency")).status_code == 403
    assert client.get("/api/ngo/summary", headers=as_role("admin")).status_code == 200


def test_small_groups_are_hidden(client, data, as_role):
    s = client.get("/api/ngo/summary", params={"months": 3}, headers=as_role("ngo")).json()
    assert s["k"] == 5 and len(s["months"]) == 3
    assert s["totals"]["reports"] == 9
    assert s["totals"]["confirmed"] is None
    assert s["totals"]["scans"] == 6 and s["totals"]["highRiskScans"] == 6
    assert s["totals"]["payments"] is None
    this = s["reportsByMonth"][-1]
    assert this["new"] == 7 and this["confirmed"] is None and this["dismissed"] == 0
    assert s["topReasons"] == [{"id": "advance_fee", "count": 6}]
    assert all("name" not in row for row in s["confirmedByLicence"])
    assert s["hiddenCells"] >= 4


def test_csv_marks_hidden_cells(client, data, as_role):
    r = client.get("/api/ngo/summary.csv", headers=as_role("ngo"))
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/csv")
    body = r.text.lstrip("﻿")
    assert body.startswith("section,month,item,count")
    assert "totals,,confirmed,<5" in body
    assert "totals,,reports,9" in body
    assert "RL1857" not in body


def test_months_are_bounded(client, data, as_role):
    h = as_role("ngo")
    assert client.get("/api/ngo/summary", params={"months": 0}, headers=h).status_code == 422
    assert client.get("/api/ngo/summary", params={"months": 25}, headers=h).status_code == 422


def test_key_lifecycle(client, data, as_role):
    h = as_role("ngo")
    r = client.post("/api/ngo/keys", json={"name": "Field app"}, headers=h)
    assert r.status_code == 201
    made = r.json()
    assert made["key"].startswith("ps_" + made["prefix"] + "_")
    listed = client.get("/api/ngo/keys", headers=h).json()["results"]
    assert listed[0]["prefix"] == made["prefix"] and "key" not in listed[0]
    assert client.delete(f"/api/ngo/keys/{made['id']}", headers=h).status_code == 204
    assert client.get("/api/ngo/keys", headers=h).json()["results"][0]["revoked"] is True
    other = as_role("ngo")
    assert client.delete(f"/api/ngo/keys/{made['id']}", headers=other).status_code == 404


def test_key_limit(client, data, as_role):
    h = as_role("ngo")
    for i in range(5):
        assert client.post("/api/ngo/keys", json={"name": f"k{i}"}, headers=h).status_code == 201
    r = client.post("/api/ngo/keys", json={"name": "one more"}, headers=h)
    assert r.status_code == 409 and r.json()["detail"]["code"] == "too_many_keys"
    assert client.post("/api/ngo/keys", json={"name": "x"}, headers=h).status_code == 422
