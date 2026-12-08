from contextlib import asynccontextmanager
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.auth import router as auth_router
from app.database import lifespan_database
from app.events import router as events_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with lifespan_database():
        yield


app = FastAPI(title="College Event Management API", lifespan=lifespan)
configured_frontend_urls = os.getenv("FRONTEND_URL", "http://localhost:3000")
allowed_origins = [
    origin.strip().rstrip("/")
    for origin in configured_frontend_urls.split(",")
    if origin.strip()
]
allowed_origins.extend(["http://localhost:3000", "http://127.0.0.1:3000"])
app.add_middleware(
    CORSMiddleware,
    allow_origins=sorted(set(allowed_origins)),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth_router)
app.include_router(events_router)


@app.get("/api/health")
async def health_check() -> dict[str, str]:
    return {"status": "ok"}
