def test_health_on_empty_database(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["ok"] is True
    assert body["database"] == "sqlite"
    assert body["agencies"] == 0
    assert body["lastImport"] is None


def test_health_rejects_post(client):
    assert client.post("/api/health").status_code == 405
