import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import DBAPIError, OperationalError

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
log = logging.getLogger("probashi")

app = FastAPI(title="Probashi Shield API", version="0.3.0")
MAX_BODY = 6 * 1024 * 1024


@app.exception_handler(OperationalError)
@app.exception_handler(DBAPIError)
async def database_down(request: Request, exc: Exception):
    log.warning("database error on %s: %s", request.url.path, type(exc).__name__)
    return JSONResponse(
        {"detail": {"code": "busy", "message": "The server is busy. Please try again in a moment."}},
        status_code=503,
        headers={"Retry-After": "5", "Cache-Control": "no-store"},
    )


@app.exception_handler(Exception)
async def server_error(request: Request, exc: Exception):
    log.exception("unhandled error on %s", request.url.path)
    return JSONResponse(
        {
            "detail": {
                "code": "server_error",
                "message": "Something went wrong on our side. Please try again.",
            }
        },
        status_code=500,
        headers={"Cache-Control": "no-store"},
    )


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


app.add_middleware(GZipMiddleware, minimum_size=1024)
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
