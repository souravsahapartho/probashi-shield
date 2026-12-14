import base64

import pytest

from app.importer import seed_sample
from app.models import AuditLog, ReportPhoto

JPEG = "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xff\xe0" + b"0" * 200).decode()
PNG = "data:image/png;base64," + base64.b64encode(b"\x89PNG\r\n\x1a\n" + b"0" * 50).decode()


def report(client, headers=None, **over):
    body = {
        "agency": "RL-2058",
        "amount_bdt": 480000,
        "description": "সৌদি ভিসার কথা বলে টাকা নিয়েছে, রসিদ দেয়নি।",
        "consent": True,
    } | over
    return client.post("/api/reports", json=body, headers=headers or {})


@pytest.fixture
def agencies(session):
    seed_sample(session)


def test_anonymous_report_with_photos(client, session, agencies):
    res = report(client, photos=[JPEG, PNG])
    assert res.status_code == 201
    body = res.json()
    assert body["ref"].startswith("R-") and body["status"] == "new"
    assert body["agencyRl"] == "RL2058" and body["photos"] == 2
    assert session.query(ReportPhoto).count() == 2


def test_unknown_licence_is_kept_as_text_only(client, agencies):
    body = report(client, agency="RL9999 Fake Travels").json()
    assert body["agencyRl"] is None and body["agency"] == "RL9999 Fake Travels"


def test_exact_agency_name_links_the_licence(client, agencies):
    assert report(client, agency="1 Plus Overseas Limited").json()["agencyRl"] == "RL1857"
    assert report(client, agency="  1 plus overseas limited ").json()["agencyRl"] == "RL1857"
    assert report(client, agency="Overseas").json()["agencyRl"] is None


def test_logged_in_worker_sees_own_reports(client, as_role, agencies):
    me, other = as_role(), as_role()
    report(client, me)
    report(client, other)
    mine = client.get("/api/reports/mine", headers=me).json()["results"]
    assert len(mine) == 1
    assert client.get("/api/reports/mine").status_code == 401


@pytest.mark.parametrize(
    "over",
    [
        {"consent": False},
        {"description": "short"},
        {"description": "x" * 2001},
        {"description": "          "},
        {"agency": ""},
        {"amount_bdt": -5},
        {"amount_bdt": 60_000_000},
        {"photos": [JPEG] * 4},
        {"photos": ["data:image/gif;base64,R0lGODlh"]},
        {"photos": ["data:image/jpeg;base64," + base64.b64encode(b"%PDF-1.7 not a photo").decode()]},
        {"photos": ["data:image/png;base64,@@@"]},
        {
            "photos": [
                "data:image/jpeg;base64,"
                + base64.b64encode(b"\xff\xd8\xff" + b"0" * (2 * 1024 * 1024)).decode()
            ]
        },
    ],
)
def test_bad_reports_are_refused(client, agencies, over):
    assert report(client, **over).status_code == 422


def test_admin_queue_review_and_counts(client, session, as_role, agencies):
    admin = as_role("admin")
    first = report(client, photos=[JPEG]).json()
    report(client, agency="RL0345")
    queue = client.get("/api/admin/reports", headers=admin).json()
    assert queue["total"] == 2 and queue["pending"] == 2
    assert [r["photos"] for r in queue["results"]] == [0, 1]

    photo = client.get(f"/api/admin/reports/{first['id']}/photos/0", headers=admin)
    assert photo.status_code == 200 and photo.headers["content-type"] == "image/jpeg"
    assert client.get(f"/api/admin/reports/{first['id']}/photos/1", headers=admin).status_code == 404

    done = client.post(
        f"/api/admin/reports/{first['id']}/review", json={"decision": "confirmed"}, headers=admin
    )
    assert done.status_code == 200 and done.json()["status"] == "confirmed"
    again = client.post(
        f"/api/admin/reports/{first['id']}/review", json={"decision": "dismissed"}, headers=admin
    )
    assert again.status_code == 409

    agency = client.get("/api/agencies", params={"q": "RL2058"}).json()["results"][0]
    assert agency["confirmedReports"] == 1
    other = client.get("/api/agencies", params={"q": "RL0345"}).json()["results"][0]
    assert other["confirmedReports"] == 0
    assert session.query(AuditLog).filter_by(action="report.confirmed").count() == 1
    assert client.get("/api/admin/reports?status=confirmed", headers=admin).json()["total"] == 1


def test_only_admins_reach_the_queue(client, as_role, agencies):
    report(client)
    assert client.get("/api/admin/reports").status_code == 401
    for role in ("worker", "agency", "ngo"):
        assert client.get("/api/admin/reports", headers=as_role(role)).status_code == 403
        assert (
            client.post(
                "/api/admin/reports/1/review", json={"decision": "confirmed"}, headers=as_role(role)
            ).status_code
            == 403
        )


def test_review_of_missing_report_and_bad_decision(client, as_role):
    admin = as_role("admin")
    assert (
        client.post(
            "/api/admin/reports/999/review", json={"decision": "confirmed"}, headers=admin
        ).status_code
        == 404
    )
    assert (
        client.post("/api/admin/reports/999/review", json={"decision": "deleted"}, headers=admin).status_code
        == 422
    )


def test_paging_is_bounded(client, as_role, agencies):
    admin = as_role("admin")
    for _ in range(3):
        report(client)
    page = client.get("/api/admin/reports?size=2&page=2", headers=admin).json()
    assert page["total"] == 3 and len(page["results"]) == 1
    assert client.get("/api/admin/reports?size=500", headers=admin).status_code == 422
    assert client.get("/api/admin/reports?page=0", headers=admin).status_code == 422


def test_admin_blocks_and_unblocks_a_user(client, as_role):
    admin = as_role("admin")
    worker = as_role("worker")
    me = client.get("/api/auth/me", headers=worker).json()
    listed = client.get("/api/admin/users?role=worker", headers=admin).json()
    assert listed["total"] == 1
    assert (
        client.patch(f"/api/admin/users/{me['id']}", json={"active": False}, headers=admin).json()["active"]
        is False
    )
    assert client.get("/api/auth/me", headers=worker).status_code == 401
    client.patch(f"/api/admin/users/{me['id']}", json={"active": True}, headers=admin)
    assert client.get("/api/auth/me", headers=worker).status_code == 200


def test_admin_cannot_block_self(client, as_role):
    admin = as_role("admin")
    me = client.get("/api/auth/me", headers=admin).json()
    assert (
        client.patch(f"/api/admin/users/{me['id']}", json={"active": False}, headers=admin).status_code == 422
    )
