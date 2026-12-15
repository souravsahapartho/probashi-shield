from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

from app.db import get_db
from app.main import app


def broken(error):
    def dep():
        raise error
        yield

    return dep


def test_database_trouble_gives_a_clear_503():
    app.dependency_overrides[get_db] = broken(OperationalError("SELECT 1", {}, Exception("gone")))
    try:
        res = TestClient(app, raise_server_exceptions=False).get("/api/costs")
    finally:
        app.dependency_overrides.clear()
    assert res.status_code == 503
    assert res.json()["detail"]["code"] == "busy"
    assert res.headers["retry-after"] == "5"


def test_unexpected_error_gives_json_not_a_crash():
    app.dependency_overrides[get_db] = broken(RuntimeError("boom"))
    try:
        res = TestClient(app, raise_server_exceptions=False).get("/api/costs")
    finally:
        app.dependency_overrides.clear()
    assert res.status_code == 500
    assert res.json()["detail"]["code"] == "server_error"
    assert "boom" not in res.text


def test_large_answers_are_compressed(client):
    res = client.get("/api/costs", headers={"Accept-Encoding": "gzip"})
    assert res.status_code == 200
    if len(res.content) >= 1024:
        assert res.headers.get("content-encoding") == "gzip"
