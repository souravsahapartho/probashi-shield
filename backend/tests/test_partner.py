import pytest

from app.importer import seed_sample
from app.models import ApiKey
from app.routers import partner


@pytest.fixture
def key(client, session, as_role):
    seed_sample(session)
    partner.reset_limits()
    made = client.post("/api/ngo/keys", json={"name": "Partner"}, headers=as_role("ngo")).json()
    yield {"X-API-Key": made["key"]}, made["id"]
    partner.reset_limits()


def test_needs_a_valid_key(client, key):
    assert client.get("/api/partner/v1/costs").status_code == 401
    r = client.get("/api/partner/v1/costs", headers={"X-API-Key": "ps_nope_nope"})
    assert r.status_code == 401 and r.json()["detail"]["code"] == "bad_key"


def test_agencies_and_costs(client, key):
    h, _ = key
    r = client.get("/api/partner/v1/agencies", params={"q": "RL1857"}, headers=h)
    assert r.status_code == 200
    [hit] = r.json()["results"]
    assert hit["rlNo"] == "RL1857" and "documentsVerified" in hit and "source" in hit
    assert "phone" not in hit and "address" not in hit
    assert r.headers["X-RateLimit-Limit"] == "60"
    costs = client.get("/api/partner/v1/costs", headers=h).json()
    assert costs["currency"] == "BDT" and costs["results"]
    stats = client.get("/api/partner/v1/stats", headers=h).json()
    assert stats["k"] == 5


def test_short_query_is_refused(client, key):
    h, _ = key
    assert client.get("/api/partner/v1/agencies", params={"q": "a"}, headers=h).status_code == 422


def test_revoked_key_stops_working(client, key, session, as_role):
    h, kid = key
    session.get(ApiKey, kid).revoked_at = partner.utcnow()
    session.commit()
    assert client.get("/api/partner/v1/costs", headers=h).status_code == 401


def test_minute_limit(client, key, session):
    h, kid = key
    session.get(ApiKey, kid).per_minute = 3
    session.commit()
    codes = [client.get("/api/partner/v1/costs", headers=h).status_code for _ in range(4)]
    assert codes == [200, 200, 200, 429]
    r = client.get("/api/partner/v1/costs", headers=h)
    assert int(r.headers["Retry-After"]) >= 1 and r.headers["X-RateLimit-Remaining"] == "0"


def test_daily_limit(client, key, session):
    h, kid = key
    session.get(ApiKey, kid).per_day = 2
    session.commit()
    codes = [client.get("/api/partner/v1/costs", headers=h).status_code for _ in range(3)]
    assert codes == [200, 200, 429]
    assert session.get(ApiKey, kid).last_used_at is not None
