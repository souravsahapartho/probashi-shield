import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import Base, get_db
from app.main import app
from app.users import create_user, start_session


@pytest.fixture
def session():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    make = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    with make() as s:
        yield s


@pytest.fixture
def client(session):
    app.dependency_overrides[get_db] = lambda: session
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
def as_role(client, session):
    made = {}

    def make(role="worker", phone=None):
        n = len(made) + 1
        user = create_user(
            session,
            name=f"{role} {n}",
            password="secret123",
            role=role,
            email=f"{role}{n}@example.com",
            phone=phone,
        )
        made[user.id] = user
        return {"Authorization": f"Bearer {start_session(session, user)}"}

    return make


@pytest.fixture(autouse=True)
def fresh_limits():
    from app import explainer
    from app.routers import auth, explain

    auth.failed_logins.clear()
    auth.signups.clear()
    explain.per_ip.clear()
    explain.overall.clear()
    explainer.cache.clear()
    yield
