from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import get_settings
from .routers import (
    admin,
    agencies,
    agency,
    auth,
    chat,
    costs,
    explain,
    feedback,
    health,
    impact,
    ngo,
    partner,
    receipts,
    reports,
    scans,
    tracker,
)

settings = get_settings()

app = FastAPI(title="Probashi Shield API", version="0.3.0")
MAX_BODY = 6 * 1024 * 1024


@app.middleware("http")
async def guard(request: Request, call_next):
    size = request.headers.get("content-length")
    if size and size.isdigit() and int(size) > MAX_BODY:
        return JSONResponse(
            {"detail": {"code": "too_large", "message": "The request is too large."}}, status_code=413
        )
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    return response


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
app.include_router(impact.router, prefix="/api")
app.include_router(explain.router, prefix="/api")
app.include_router(chat.router, prefix="/api")
