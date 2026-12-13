from collections.abc import Callable
from typing import Annotated

from fastapi import Depends, Header, HTTPException, status
from sqlalchemy import select

from .db import DbSession
from .models import AuthSession, User
from .security import as_utc, token_hash, utcnow

ROLES = ("worker", "agency", "admin", "ngo")


def _bearer(authorization: str | None) -> str | None:
    if not authorization:
        return None
    scheme, _, token = authorization.partition(" ")
    return token.strip() if scheme.lower() == "bearer" and token.strip() else None


def _unauthorized(code: str, message: str) -> HTTPException:
    return HTTPException(
        status.HTTP_401_UNAUTHORIZED,
        detail={"code": code, "message": message},
        headers={"WWW-Authenticate": "Bearer"},
    )


def optional_user(db: DbSession, authorization: Annotated[str | None, Header()] = None) -> User | None:
    token = _bearer(authorization)
    if token is None:
        return None
    session = db.get(AuthSession, token_hash(token))
    if session is None:
        raise _unauthorized("invalid_session", "Please log in again.")
    if as_utc(session.expires_at) <= utcnow():
        db.delete(session)
        db.commit()
        raise _unauthorized("session_expired", "Your session has expired. Please log in again.")
    user = db.scalar(select(User).where(User.id == session.user_id, User.active.is_(True)))
    if user is None:
        raise _unauthorized("invalid_session", "Please log in again.")
    return user


def current_user(user: Annotated[User | None, Depends(optional_user)]) -> User:
    if user is None:
        raise _unauthorized("login_required", "Please log in first.")
    return user


def require_role(*roles: str) -> Callable[[User], User]:
    def check(user: Annotated[User, Depends(current_user)]) -> User:
        if user.role not in roles:
            raise HTTPException(
                status.HTTP_403_FORBIDDEN, detail={"code": "forbidden", "message": "Not allowed."}
            )
        return user

    return check


CurrentUser = Annotated[User, Depends(current_user)]
OptionalUser = Annotated[User | None, Depends(optional_user)]
AdminUser = Annotated[User, Depends(require_role("admin"))]
