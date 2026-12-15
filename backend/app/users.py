from datetime import timedelta

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from .models import AuthSession, User
from .security import hash_password, new_token, normalize_email, normalize_phone, token_hash, utcnow

SESSION_HOURS = 1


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


def ensure_admin(db: Session, *, email: str | None, password: str | None, name: str | None = None) -> str:
    if not email or not password:
        return "No ADMIN_EMAIL and ADMIN_PASSWORD set, so no admin was added"
    if len(password) < 8:
        return "ADMIN_PASSWORD needs 8 or more characters, so no admin was added"
    email_n = normalize_email(email)
    if not email_n:
        return "ADMIN_EMAIL is not a valid address, so no admin was added"
    found = db.scalar(select(User).where(User.email == email_n))
    if found:
        return f"{email_n} already has an account ({found.role}), nothing changed"
    user = create_user(db, name=name or "Admin", password=password, role="admin", email=email_n)
    return f"Created admin account {user.id} for {user.email}"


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
            expires_at=now + timedelta(hours=SESSION_HOURS),
        )
    )
    user.last_login_at = now
    db.commit()
    return token


def public(user: User) -> dict:
    return {"id": user.id, "name": user.name, "phone": user.phone, "email": user.email, "role": user.role}
