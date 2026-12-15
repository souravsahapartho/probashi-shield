from datetime import timedelta

import pytest

from app.cli import main as cli
from app.models import AuthSession
from app.security import hash_password, normalize_phone, verify_password
from app.users import ensure_admin


def signup(client, **over):
    body = {"name": "রহিম উদ্দিন", "phone": "01712345678", "password": "secret123"} | over
    return client.post("/api/auth/signup", json=body)


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def test_password_hash_round_trip():
    stored = hash_password("secret123")
    assert stored.startswith("scrypt$") and "secret123" not in stored
    assert verify_password("secret123", stored)
    assert not verify_password("secret124", stored)
    assert not verify_password("secret123", "garbage")


@pytest.mark.parametrize(
    ("raw", "want"),
    [
        ("01712345678", "01712345678"),
        ("+8801712345678", "01712345678"),
        ("8801712-345678", "01712345678"),
        ("০১৭১২৩৪৫৬৭৮", "01712345678"),
        ("01212345678", None),
        ("0171234567", None),
        ("", None),
    ],
)
def test_phone_numbers(raw, want):
    assert normalize_phone(raw) == want


def test_worker_signs_up_and_sees_profile(client):
    res = signup(client)
    assert res.status_code == 201
    body = res.json()
    assert body["user"]["role"] == "worker" and body["user"]["name"] == "রহিম উদ্দিন"
    me = client.get("/api/auth/me", headers=auth(body["token"]))
    assert me.status_code == 200 and me.json()["phone"] == "01712345678"


def test_agency_can_sign_up_but_not_admin(client):
    assert signup(client, role="agency", phone=None, email="desk@agency.example.com").status_code == 201
    assert signup(client, role="admin", phone="01812345678").status_code == 422
    assert signup(client, role="ngo", phone="01912345678").status_code == 422


def test_duplicate_number_in_any_format_is_refused(client):
    assert signup(client).status_code == 201
    res = signup(client, phone="+880 1712-345678")
    assert res.status_code == 409 and res.json()["detail"]["code"] == "already_registered"


@pytest.mark.parametrize(
    "over",
    [
        {"phone": "12345"},
        {"phone": None, "email": None},
        {"email": "not-an-email", "phone": None},
        {"password": "short"},
        {"name": "x"},
        {"name": "ক" * 81},
        {"password": "p" * 129},
    ],
)
def test_bad_signups(client, over):
    assert signup(client, **over).status_code == 422


def test_login_with_phone_in_bangla_digits_or_email(client):
    signup(client, email="Rahim@Example.com")
    for login in ("০১৭১২৩৪৫৬৭৮", "rahim@example.com"):
        res = client.post("/api/auth/login", json={"login": login, "password": "secret123"})
        assert res.status_code == 200, login
        assert client.get("/api/auth/me", headers=auth(res.json()["token"])).status_code == 200


def test_wrong_password_and_unknown_user_look_the_same(client):
    signup(client)
    wrong = client.post("/api/auth/login", json={"login": "01712345678", "password": "nope-nope"})
    nobody = client.post("/api/auth/login", json={"login": "01812345678", "password": "secret123"})
    assert wrong.status_code == nobody.status_code == 401
    assert wrong.json() == nobody.json()


def test_me_needs_a_valid_token(client):
    assert client.get("/api/auth/me").json()["detail"]["code"] == "login_required"
    assert client.get("/api/auth/me", headers=auth("made-up")).status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": "Basic abc"}).status_code == 401


def test_expired_session_is_refused_and_removed(client, session):
    token = signup(client).json()["token"]
    row = session.query(AuthSession).one()
    row.expires_at = row.created_at - timedelta(minutes=1)
    session.commit()
    res = client.get("/api/auth/me", headers=auth(token))
    assert res.status_code == 401 and res.json()["detail"]["code"] == "session_expired"
    assert session.query(AuthSession).count() == 0


def test_session_lasts_one_hour(client, session):
    signup(client)
    row = session.query(AuthSession).one()
    assert row.expires_at - row.created_at == timedelta(hours=1)


def test_logout_ends_the_session(client):
    token = signup(client).json()["token"]
    assert client.post("/api/auth/logout", headers=auth(token)).status_code == 204
    assert client.get("/api/auth/me", headers=auth(token)).status_code == 401


def test_signing_up_twice_quickly_makes_one_account(client):
    results = [signup(client).status_code for _ in range(2)]
    assert sorted(results) == [201, 409]


def test_cli_creates_admin(session, monkeypatch, capsys):
    monkeypatch.setattr("app.cli.SessionLocal", lambda: session)
    monkeypatch.setenv("PS_NEW_PASSWORD", "admin-pass-1")
    cli(["create-user", "--name", "Admin", "--role", "admin", "--email", "admin@example.com"])
    assert "Created admin account" in capsys.readouterr().out


def test_first_admin_comes_from_env_once(session, monkeypatch, capsys):
    monkeypatch.setattr("app.cli.SessionLocal", lambda: session)
    cli(["ensure-admin"])
    assert "no admin was added" in capsys.readouterr().out

    monkeypatch.setenv("ADMIN_EMAIL", "Boss@Example.com")
    monkeypatch.setenv("ADMIN_PASSWORD", "short")
    cli(["ensure-admin"])
    assert "8 or more" in capsys.readouterr().out

    monkeypatch.setenv("ADMIN_PASSWORD", "admin-pass-1")
    cli(["ensure-admin"])
    assert "Created admin account" in capsys.readouterr().out
    cli(["ensure-admin"])
    assert "already has an account (admin)" in capsys.readouterr().out


def test_first_admin_can_log_in(client, session):
    ensure_admin(session, email="boss@example.com", password="admin-pass-1")
    res = client.post("/api/auth/login", json={"login": "boss@example.com", "password": "admin-pass-1"})
    assert res.status_code == 200
    assert res.json()["user"]["role"] == "admin"
