import ssl
from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends
from sqlalchemy import create_engine, make_url
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from .config import get_settings


class Base(DeclarativeBase):
    pass


LOCAL_HOSTS = {None, "", "localhost", "127.0.0.1", "::1"}


def connect_args(url: str) -> dict:
    parsed = make_url(url)
    if parsed.drivername.startswith("sqlite"):
        return {"check_same_thread": False}
    if parsed.drivername.startswith("mysql"):
        args = {"charset": "utf8mb4"}
        if parsed.host not in LOCAL_HOSTS and not any(k.startswith("ssl") for k in parsed.query):
            args["ssl"] = ssl.create_default_context()
        return args
    return {}


def make_engine(url: str | None = None):
    url = url or get_settings().sqlalchemy_url
    return create_engine(url, connect_args=connect_args(url), pool_pre_ping=True, pool_recycle=280)


engine = make_engine()
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    with SessionLocal() as session:
        yield session


DbSession = Annotated[Session, Depends(get_db)]
