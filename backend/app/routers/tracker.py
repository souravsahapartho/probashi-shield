from fastapi import APIRouter
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

from ..db import DbSession
from ..deps import CurrentUser
from ..models import TrackerStep
from ..security import utcnow

STEPS = 9
router = APIRouter(prefix="/tracker", tags=["tracker"])


class Progress(BaseModel):
    done: list[int] = Field(max_length=STEPS * 2)


def view(db, user) -> dict:
    done = sorted(db.scalars(select(TrackerStep.step).where(TrackerStep.user_id == user.id)).all())
    return {"steps": STEPS, "done": done, "percent": round(len(done) * 100 / STEPS)}


@router.get("")
def get_tracker(db: DbSession, user: CurrentUser):
    return view(db, user)


@router.put("")
def save_tracker(body: Progress, db: DbSession, user: CurrentUser):
    wanted = {i for i in body.done if 0 <= i < STEPS}
    have = set(db.scalars(select(TrackerStep.step).where(TrackerStep.user_id == user.id)).all())
    if have - wanted:
        db.execute(
            delete(TrackerStep).where(TrackerStep.user_id == user.id, TrackerStep.step.in_(have - wanted))
        )
    now = utcnow()
    db.add_all(TrackerStep(user_id=user.id, step=i, done_at=now) for i in sorted(wanted - have))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
    return view(db, user)
