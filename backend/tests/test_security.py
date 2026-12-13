from app.routers import auth


def test_login_slows_down_after_repeated_failures(client, as_role, monkeypatch):
    monkeypatch.setattr(auth, "failed_logins", auth.Window(3, 900))
    as_role("worker", phone="01711000001")
    bad = {"login": "01711000001", "password": "wrong-pass"}
    codes = [client.post("/api/auth/login", json=bad).status_code for _ in range(4)]
    assert codes == [401, 401, 401, 429]
    r = client.post("/api/auth/login", json={"login": "01711000001", "password": "secret123"})
    assert r.status_code == 429 and int(r.headers["Retry-After"]) > 0


def test_good_login_clears_failures(client, as_role, monkeypatch):
    monkeypatch.setattr(auth, "failed_logins", auth.Window(3, 900))
    as_role("worker", phone="01711000002")
    for _ in range(2):
        client.post("/api/auth/login", json={"login": "01711000002", "password": "nope-nope"})
    ok = client.post("/api/auth/login", json={"login": "01711000002", "password": "secret123"})
    assert ok.status_code == 200
    codes = [
        client.post("/api/auth/login", json={"login": "01711000002", "password": "nope-nope"}).status_code
        for _ in range(3)
    ]
    assert codes == [401, 401, 401]


def test_signups_are_limited_per_address(client, monkeypatch):
    monkeypatch.setattr(auth, "signups", auth.Window(2, 3600))
    body = lambda n: {"name": "Test", "password": "test-pass-1", "phone": f"0171100010{n}"}  # noqa: E731
    codes = [client.post("/api/auth/signup", json=body(n)).status_code for n in range(3)]
    assert codes == [201, 201, 429]


def test_big_bodies_are_refused_and_headers_set(client):
    r = client.post("/api/auth/login", content=b"{}", headers={"content-length": str(7 * 1024 * 1024)})
    assert r.status_code == 413
    h = client.get("/api/health").headers
    assert h["X-Content-Type-Options"] == "nosniff" and h["X-Frame-Options"] == "DENY"
