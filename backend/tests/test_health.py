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


def test_health_answers_head_for_uptime_checks(client):
    res = client.head("/api/health")
    assert res.status_code == 200
    assert res.content == b""
