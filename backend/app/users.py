from datetime import timedelta

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from .models import AuthSession, User
from .security import hash_password, new_token, normalize_email, normalize_phone, token_hash, utcnow

SESSION_DAYS = 30


class UserError(ValueError):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code
        self.message = message


def create_user(db: Session, *, name: str, password: str, role: str, phone=None, email=None) -> User:
    phone_n, email_n = normalize_phone(phone), normalize_email(email)
    if phone and not phone_n:
        raise UserError("bad_phone", "Enter a Bangladeshi mobile number like 01712345678.")
    if email and not email_n:
        raise UserError("bad_email", "Enter a valid email address.")
    if not phone_n and not email_n:
        raise UserError("contact_required", "Enter a mobile number or an email address.")
    taken = [User.phone == phone_n] if phone_n else []
    taken += [User.email == email_n] if email_n else []
    if db.scalar(select(User.id).where(or_(*taken))):
        raise UserError("already_registered", "An account with this number or email already exists.")
    user = User(
        name=name.strip(),
        phone=phone_n,
        email=email_n,
        password_hash=hash_password(password),
        role=role,
        active=True,
        created_at=utcnow(),
    )
    db.add(user)
    db.commit()
    return user


def find_by_login(db: Session, login: str) -> User | None:
    phone, email = normalize_phone(login), normalize_email(login)
    if phone:
        return db.scalar(select(User).where(User.phone == phone))
    if email:
        return db.scalar(select(User).where(User.email == email))
    return None


def start_session(db: Session, user: User) -> str:
    token = new_token()
    now = utcnow()
    db.add(
        AuthSession(
            token_hash=token_hash(token),
            user_id=user.id,
            created_at=now,
            expires_at=now + timedelta(days=SESSION_DAYS),
        )
    )
    user.last_login_at = now
    db.commit()
    return token


def public(user: User) -> dict:
    return {"id": user.id, "name": user.name, "phone": user.phone, "email": user.email, "role": user.role}
