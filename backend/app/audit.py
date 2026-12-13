from sqlalchemy.orm import Session

from .models import AuditLog
from .security import utcnow


def record(db: Session, actor_id: int | None, action: str, target: str, **detail) -> None:
    db.add(AuditLog(at=utcnow(), actor_id=actor_id, action=action, target=target, detail=detail or None))
