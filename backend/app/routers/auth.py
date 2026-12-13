from typing import Annotated, Literal

from fastapi import APIRouter, Header, HTTPException, Request, Response, status
from pydantic import BaseModel, Field

from ..config import get_settings
from ..db import DbSession
from ..deps import CurrentUser
from ..models import AuthSession
from ..security import token_hash, verify_password
from ..throttle import Window, client_ip, slow_down
from ..users import UserError, create_user, find_by_login, public, start_session

router = APIRouter(prefix="/auth", tags=["auth"])
settings = get_settings()
failed_logins = Window(settings.login_fail_limit, 15 * 60)
signups = Window(settings.signup_per_hour, 60 * 60)


class SignUp(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    password: str = Field(min_length=8, max_length=128)
    phone: str | None = Field(default=None, max_length=20)
    email: str | None = Field(default=None, max_length=160)
    role: Literal["worker", "agency"] = "worker"


class Login(BaseModel):
    login: str = Field(min_length=3, max_length=160)
    password: str = Field(min_length=1, max_length=128)


@router.post("/signup", status_code=status.HTTP_201_CREATED)
def signup(body: SignUp, db: DbSession, request: Request):
    ip = client_ip(request)
    if wait := signups.wait(ip):
        raise slow_down(wait)
    signups.add(ip)
    try:
        user = create_user(
            db, name=body.name, password=body.password, role=body.role, phone=body.phone, email=body.email
        )
    except UserError as e:
        code = (
            status.HTTP_409_CONFLICT
            if e.code == "already_registered"
            else status.HTTP_422_UNPROCESSABLE_ENTITY
        )
        raise HTTPException(code, detail={"code": e.code, "message": e.message}) from e
    return {"token": start_session(db, user), "user": public(user)}


@router.post("/login")
def login(body: Login, db: DbSession):
    key = body.login.strip().lower()
    if wait := failed_logins.wait(key):
        raise slow_down(wait)
    user = find_by_login(db, body.login)
    if user is None or not user.active or not verify_password(body.password, user.password_hash):
        failed_logins.add(key)
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            detail={"code": "bad_login", "message": "The number, email or password is wrong."},
        )
    failed_logins.forget(key)
    return {"token": start_session(db, user), "user": public(user)}


@router.get("/me")
def me(user: CurrentUser):
    return public(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(user: CurrentUser, db: DbSession, authorization: Annotated[str | None, Header()] = None):
    token = (authorization or "").partition(" ")[2].strip()
    session = db.get(AuthSession, token_hash(token))
    if session is not None:
        db.delete(session)
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
