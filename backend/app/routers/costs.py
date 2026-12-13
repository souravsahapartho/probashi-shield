from fastapi import APIRouter, Response
from sqlalchemy import select

from ..db import DbSession
from ..models import CostReference

router = APIRouter()


@router.get("/costs")
def list_costs(db: DbSession, response: Response):
    response.headers["Cache-Control"] = "public, max-age=300, s-maxage=3600"
    rows = db.scalars(select(CostReference).order_by(CostReference.country_en)).all()
    return {
        "results": [
            {
                "key": c.country_key,
                "bn": c.country_bn,
                "en": c.country_en,
                "maxCostBdt": c.max_cost_bdt,
                "source": c.source,
                "sourceYear": c.source_year,
            }
            for c in rows
        ]
    }
