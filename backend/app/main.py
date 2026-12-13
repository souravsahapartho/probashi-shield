from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .routers import (
    admin,
    agencies,
    agency,
    auth,
    costs,
    feedback,
    health,
    ngo,
    partner,
    receipts,
    reports,
    scans,
    tracker,
)

settings = get_settings()

app = FastAPI(title="Probashi Shield API", version="0.3.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type", "X-API-Key"],
    expose_headers=["X-RateLimit-Limit", "X-RateLimit-Remaining", "X-Daily-Remaining", "Retry-After"],
)
app.include_router(health.router, prefix="/api")
app.include_router(agencies.router, prefix="/api")
app.include_router(costs.router, prefix="/api")
app.include_router(auth.router, prefix="/api")
app.include_router(reports.router, prefix="/api")
app.include_router(admin.router, prefix="/api")
app.include_router(receipts.router, prefix="/api")
app.include_router(tracker.router, prefix="/api")
app.include_router(scans.router, prefix="/api")
app.include_router(feedback.router, prefix="/api")
app.include_router(agency.router, prefix="/api")
app.include_router(ngo.router, prefix="/api")
app.include_router(partner.router, prefix="/api")
