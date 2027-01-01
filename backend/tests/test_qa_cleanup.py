from app.importer import seed_sample
from app.models import Report, User
from app.users import create_user, start_session


def login(session, name, role="worker", email=None):
    user = create_user(session, name=name, password="secret123", role=role, email=email)
    return user, {"Authorization": f"Bearer {start_session(session, user)}"}


def test_only_admins_see_or_remove_test_rows(client, as_role):
    for role in ("worker", "agency", "ngo"):
        h = as_role(role)
        assert client.get("/api/admin/qa-data", headers=h).status_code == 403
        assert client.delete("/api/admin/qa-data?expect=1", headers=h).status_code == 403


def test_lists_and_removes_only_labelled_rows(client, session, as_role):
    seed_sample(session)
    admin = as_role("admin")
    qa_user, qa = login(session, "QA (test) worker", email="qa@example.com")
    real_user, real = login(session, "Rahima Begum", email="rahima@example.com")
    body = {"agency": "RL-2058", "amount_bdt": 1000, "description": "QA (test) report", "consent": True}
    assert client.post("/api/reports", json=body, headers=real).status_code == 201
    assert (
        client.post("/api/reports", json=body | {"description": "real report"}, headers=qa).status_code == 201
    )
    assert (
        client.post("/api/reports", json=body | {"description": "real report"}, headers=real).status_code
        == 201
    )
    r = {
        "paid_on": "2026-12-01",
        "payee": "QA (test) payee",
        "amount_bdt": 10,
        "purpose": "agent",
        "method": "cash",
        "has_receipt": False,
    }
    assert client.post("/api/receipts", json=r, headers=real).status_code == 201
    assert client.post("/api/receipts", json=r | {"payee": "Karim"}, headers=real).status_code == 201

    got = client.get("/api/admin/qa-data", headers=admin).json()
    assert got["label"] == "QA (test)"
    assert got["counts"]["users"] == 1
    assert got["counts"]["reports"] == 2
    assert got["counts"]["receipts"] == 1
    total = got["counts"]["total"]
    assert total == len(got["items"])

    wrong = client.delete(f"/api/admin/qa-data?expect={total + 1}", headers=admin)
    assert wrong.status_code == 409
    assert session.get(User, qa_user.id) is not None

    done = client.delete(f"/api/admin/qa-data?expect={total}", headers=admin)
    assert done.status_code == 200
    assert done.json()["removed"]["total"] == total
    assert session.get(User, qa_user.id) is None
    assert session.get(User, real_user.id) is not None
    left = [x.description for x in session.query(Report).all()]
    assert left == ["real report"]
    assert client.get("/api/admin/qa-data", headers=admin).json()["counts"]["total"] == 0


def test_admin_accounts_are_never_removed(client, session):
    user, h = login(session, "QA (test) admin", role="admin", email="qaadmin@example.com")
    assert client.get("/api/admin/qa-data", headers=h).json()["counts"]["users"] == 0


def test_names_like_qa_worker_test_and_qa_emails_count_too(client, session, as_role):
    admin = as_role("admin")
    login(session, "QA Worker (test)", email="qa.worker.1@example.com")
    login(session, "QA block (test)", email="someone@example.com")
    login(session, "Karim", email="qa.agency.9@example.com")
    login(session, "QA Rahim", email="rahim@example.com")
    got = client.get("/api/admin/qa-data", headers=admin).json()
    names = sorted(x["label"] for x in got["items"] if x["kind"] == "user")
    assert names == ["Karim", "QA Worker (test)", "QA block (test)"]
