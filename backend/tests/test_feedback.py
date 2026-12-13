from app.models import RiskFeedback


def test_anyone_can_correct_a_score(client):
    r = client.post(
        "/api/feedback",
        json={"text": "আজই বিকাশে টাকা পাঠান", "score": 91, "level": "high", "label": "scam", "model_version": 1},
    )
    assert r.status_code == 201
    assert r.json()["id"] > 0


def test_feedback_is_checked(client):
    base = {"text": "x", "score": 10, "level": "low", "label": "safe", "model_version": 1}
    assert client.post("/api/feedback", json={**base, "label": "maybe"}).status_code == 422
    assert client.post("/api/feedback", json={**base, "score": 101}).status_code == 422
    assert client.post("/api/feedback", json={**base, "text": "   "}).status_code == 422
    assert client.post("/api/feedback", json={**base, "text": "y" * 20001}).status_code == 422


def test_long_text_is_cut_and_kept_without_a_name(client, as_role, session):
    h = as_role("worker")
    client.post(
        "/api/feedback",
        headers=h,
        json={"text": "a " * 3000, "score": 50, "level": "medium", "label": "safe", "model_version": 1},
    )
    admin = as_role("admin")
    item = client.get("/api/admin/feedback", headers=admin).json()["items"][0]
    assert len(item["text"]) == 2000
    assert "user_id" not in {c.name for c in RiskFeedback.__table__.columns}


def test_only_admins_see_and_export_feedback(client, as_role):
    client.post(
        "/api/feedback",
        json={"text": "সার্ভিস চার্জ আগে দিন", "score": 80, "level": "high", "label": "scam", "model_version": 1},
    )
    client.post(
        "/api/feedback",
        json={"text": "ব্যাংকে জমা দিন", "score": 75, "level": "high", "label": "safe", "model_version": 1},
    )
    client.post(
        "/api/feedback",
        json={"text": "জানি না", "score": 40, "level": "medium", "label": "unsure", "model_version": 1},
    )
    assert client.get("/api/admin/feedback").status_code == 401
    assert client.get("/api/admin/feedback", headers=as_role("worker")).status_code == 403
    admin = as_role("admin")
    d = client.get("/api/admin/feedback", headers=admin).json()
    assert d["total"] == 3 and d["agree"] == 1
    csv = client.get("/api/admin/feedback.csv", headers=admin)
    assert csv.status_code == 200
    lines = csv.text.lstrip("﻿").strip().splitlines()
    assert lines[0].startswith("id,created_at,label")
    assert len(lines) == 3
    assert "সার্ভিস চার্জ" in csv.text
