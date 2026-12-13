from app.importer import seed_sample
from app.models import Scan
from app.security import utcnow


def test_impact_counts_are_public_and_hide_small_numbers(client, session, as_role):
    seed_sample(session)
    as_role("worker")
    for _ in range(6):
        session.add(
            Scan(
                user_id=1,
                created_at=utcnow(),
                source="text",
                excerpt="e",
                risk_score=10,
                level="low",
                reasons=[],
            )
        )
    session.commit()
    r = client.get("/api/impact")
    assert r.status_code == 200 and "max-age=60" in r.headers["Cache-Control"]
    body = r.json()
    assert body["scans"] == 6
    assert body["workers"] is None
    assert body["highRiskScans"] == 0
    assert body["agenciesListed"] == 40
