import pytest


def test_tracker_saves_progress_per_user(client, as_role):
    me, other = as_role(), as_role()
    assert client.get("/api/tracker", headers=me).json() == {"steps": 9, "done": [], "percent": 0}
    body = client.put("/api/tracker", json={"done": [2, 0, 2, 99, -1]}, headers=me).json()
    assert body["done"] == [0, 2] and body["percent"] == 22
    assert client.put("/api/tracker", json={"done": [0, 2]}, headers=me).json()["done"] == [0, 2]
    assert client.put("/api/tracker", json={"done": [2, 3]}, headers=me).json()["done"] == [2, 3]
    assert client.get("/api/tracker", headers=other).json()["done"] == []
    assert client.put("/api/tracker", json={"done": list(range(9))}, headers=me).json()["percent"] == 100


def test_tracker_needs_login_and_a_list(client, as_role):
    assert client.get("/api/tracker").status_code == 401
    assert client.put("/api/tracker", json={"done": "all"}, headers=as_role()).status_code == 422
    assert client.put("/api/tracker", json={"done": list(range(19))}, headers=as_role()).status_code == 422


def scan(client, headers, **over):
    body = {
        "text": "বেতন ১ লাখ টাকা, আজই ৫০ হাজার টাকা অগ্রিম দিন",
        "risk_score": 82,
        "level": "high",
        "reasons": ["advance_fee"],
    }
    return client.post("/api/scans", json=body | over, headers=headers)


def test_scan_history_is_private_and_trimmed(client, as_role):
    me, other = as_role(), as_role()
    assert scan(client, me).status_code == 201
    long = scan(client, me, text="ক " * 1000).json()
    assert len(long["excerpt"]) == 300 and long["excerpt"].endswith("...")
    mine = client.get("/api/scans", headers=me).json()
    assert mine["total"] == 2 and mine["results"][0]["id"] == long["id"]
    assert client.get("/api/scans", headers=other).json()["total"] == 0
    assert client.delete(f"/api/scans/{long['id']}", headers=other).status_code == 404
    assert client.delete(f"/api/scans/{long['id']}", headers=me).status_code == 204


@pytest.mark.parametrize(
    "over",
    [
        {"text": ""},
        {"text": "   \n  "},
        {"text": "x" * 20_001},
        {"risk_score": 101},
        {"level": "extreme"},
        {"source": "video"},
        {"reasons": ["r"] * 21},
    ],
)
def test_bad_scans(client, as_role, over):
    assert scan(client, as_role(), **over).status_code == 422
