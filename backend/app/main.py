from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .routers import agencies, auth, costs, health

settings = get_settings()

app = FastAPI(title="Probashi Shield API", version="0.3.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)
app.include_router(health.router, prefix="/api")
app.include_router(agencies.router, prefix="/api")
app.include_router(costs.router, prefix="/api")
app.include_router(auth.router, prefix="/api")
