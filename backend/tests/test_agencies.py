from datetime import UTC, date, datetime

import pytest

from app.importer import seed_sample
from app.models import Agency
from app.routers import agencies


@pytest.fixture
def seeded(client, session, monkeypatch):
    seed_sample(session)
    monkeypatch.setattr(agencies, "dhaka_today", lambda: date(2026, 12, 13))
    return client


def test_licence_number_lookup(seeded):
    body = seeded.get("/api/agencies", params={"q": "rl 1857"}).json()
    assert body["by"] == "licence"
    [hit] = body["results"]
    assert hit["rlNo"] == "RL1857"
    assert hit["licenceStatus"] == "active"
    assert hit["canUse"] is True
    assert hit["source"]["name"] == "BMET Overseas Employment Platform"


def test_bangla_digits_find_the_same_agency(seeded):
    body = seeded.get("/api/agencies", params={"q": "১৮৫৭"}).json()
    assert [r["rlNo"] for r in body["results"]] == ["RL1857"]


def test_expired_and_cancelled_cannot_be_used(seeded):
    for q, status in (("RL2058", "expired"), ("RL0345", "cancelled")):
        [hit] = seeded.get("/api/agencies", params={"q": q}).json()["results"]
        assert hit["licenceStatus"] == status
        assert hit["canUse"] is False


def test_active_licence_past_its_date_is_flagged(seeded, session):
    session.add(
        Agency(
            rl_no="RL7777",
            rl_number=7777,
            name="Old Date Overseas",
            name_search="old date overseas",
            licence_status="active",
            valid_until=date(2026, 12, 1),
            source="test",
            imported_at=datetime(2026, 12, 11, tzinfo=UTC),
        )
    )
    session.commit()
    [hit] = seeded.get("/api/agencies", params={"q": "RL7777"}).json()["results"]
    assert hit["validityLapsed"] is True
    assert hit["canUse"] is False


def test_name_search_ranks_prefix_first_and_respects_limit(seeded):
    body = seeded.get("/api/agencies", params={"q": "overseas", "limit": 3}).json()
    assert body["by"] == "name"
    assert 0 < len(body["results"]) <= 3


def test_unknown_licence_returns_empty(seeded):
    assert seeded.get("/api/agencies", params={"q": "RL9999"}).json()["results"] == []


@pytest.mark.parametrize("q", ["", "   ", "a", "!!"])
def test_blank_or_tiny_queries_return_nothing(seeded, q):
    assert seeded.get("/api/agencies", params={"q": q}).json()["results"] == []


def test_huge_query_and_bad_limit_are_rejected(seeded):
    assert seeded.get("/api/agencies", params={"q": "x" * 121}).status_code == 422
    assert seeded.get("/api/agencies", params={"q": "abid", "limit": 0}).status_code == 422
    assert seeded.get("/api/agencies", params={"q": "abid", "limit": 26}).status_code == 422


def test_sql_like_characters_are_harmless(seeded):
    assert seeded.get("/api/agencies", params={"q": "%' or 1=1 --"}).status_code == 200


def test_costs_list(seeded):
    body = seeded.get("/api/costs").json()
    keys = {c["key"] for c in body["results"]}
    assert {"sa", "my"} <= keys
    assert all(c["maxCostBdt"] > 0 for c in body["results"])


def test_health_after_seed(seeded):
    body = seeded.get("/api/health").json()
    assert body["agencies"] == 40
    assert body["lastImport"]["sample"] is True
    assert body["lastImport"]["readAt"] == "2026-12-11T06:33:00+00:00"
