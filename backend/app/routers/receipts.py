from datetime import date, timedelta
from typing import Literal

from fastapi import APIRouter, HTTPException, Response, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select

from ..db import DbSession
from ..deps import CurrentUser
from ..images import ImageError, decode_photo
from ..models import Receipt
from ..security import utcnow
from .agencies import dhaka_today

router = APIRouter(prefix="/receipts", tags=["receipts"])


class NewReceipt(BaseModel):
    paid_on: date
    payee: str = Field(min_length=2, max_length=120)
    amount_bdt: int = Field(ge=1, le=50_000_000)
    purpose: Literal["agent", "visa", "medical", "training", "ticket", "other"]
    method: Literal["bank", "bkash", "nagad", "rocket", "cash"]
    bank: str | None = Field(default=None, max_length=80)
    reference: str | None = Field(default=None, max_length=80)
    note: str | None = Field(default=None, max_length=300)
    has_receipt: bool = False
    photo: str | None = None

    @field_validator("payee", "bank", "reference", "note")
    @classmethod
    def strip(cls, v: str | None) -> str | None:
        return (v or "").strip() or None


def weak(r: Receipt) -> bool:
    return r.method == "cash" or not r.has_receipt


def shape(r: Receipt) -> dict:
    return {
        "id": r.id,
        "paidOn": r.paid_on.isoformat(),
        "payee": r.payee,
        "amountBdt": r.amount_bdt,
        "purpose": r.purpose,
        "method": r.method,
        "bank": r.bank,
        "reference": r.reference,
        "note": r.note,
        "hasReceipt": r.has_receipt,
        "hasPhoto": r.photo is not None,
        "weakProof": weak(r),
    }


def mine(db, user, receipt_id: int) -> Receipt:
    r = db.get(Receipt, receipt_id)
    if r is None or r.user_id != user.id:
        raise HTTPException(404, detail={"code": "not_found", "message": "Receipt not found."})
    return r


@router.get("")
def list_receipts(db: DbSession, user: CurrentUser):
    rows = db.scalars(
        select(Receipt).where(Receipt.user_id == user.id).order_by(Receipt.paid_on, Receipt.id)
    ).all()
    return {
        "summary": {
            "totalBdt": sum(r.amount_bdt for r in rows),
            "payments": len(rows),
            "weakProof": sum(weak(r) for r in rows),
        },
        "results": [shape(r) for r in rows],
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def add_receipt(body: NewReceipt, db: DbSession, user: CurrentUser):
    today = dhaka_today()
    if body.paid_on > today + timedelta(days=1) or body.paid_on.year < 2000:
        raise HTTPException(422, detail={"code": "bad_date", "message": "Check the payment date."})
    kind = raw = None
    if body.photo:
        try:
            kind, raw = decode_photo(body.photo)
        except ImageError as e:
            raise HTTPException(422, detail={"code": "bad_photo", "message": str(e)}) from e
    r = Receipt(
        user_id=user.id,
        paid_on=body.paid_on,
        payee=body.payee,
        amount_bdt=body.amount_bdt,
        purpose=body.purpose,
        method=body.method,
        bank=body.bank if body.method == "bank" else None,
        reference=None if body.method == "cash" else body.reference,
        note=body.note,
        has_receipt=body.has_receipt or raw is not None,
        photo_type=kind,
        photo=raw,
        created_at=utcnow(),
    )
    db.add(r)
    db.commit()
    return shape(r)


@router.get("/{receipt_id}/photo")
def receipt_photo(receipt_id: int, db: DbSession, user: CurrentUser):
    r = mine(db, user, receipt_id)
    if r.photo is None:
        raise HTTPException(404, detail={"code": "not_found", "message": "No photo for this receipt."})
    return Response(r.photo, media_type=r.photo_type, headers={"Cache-Control": "private, no-store"})


@router.delete("/{receipt_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_receipt(receipt_id: int, db: DbSession, user: CurrentUser):
    db.delete(mine(db, user, receipt_id))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
