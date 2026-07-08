"""Aura_AI — FastAPI application entry point."""
from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .config import FACES_DIR, settings
from .database import SessionLocal, init_db
from .routers import admin, recognition, users
from .services.indexing import reload_index


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    db = SessionLocal()
    try:
        n = reload_index(db)
        print(f"[startup] loaded {n} face embedding(s) into the index.")
    finally:
        db.close()
    print(f"[startup] AI greetings: {'ENABLED' if settings.has_ai else 'template fallback'}")
    yield


app = FastAPI(title="Aura_AI", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(users.router)
app.include_router(admin.router)
app.include_router(recognition.router)

# Serve enrolled face crops (for the admin/user views).
app.mount("/faces", StaticFiles(directory=str(FACES_DIR)), name="faces")


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/config")
def public_config():
    return {
        "ai_enabled": settings.has_ai,
        "workday_hours": settings.workday_hours,
        "overtime_threshold_hours": settings.overtime_threshold_hours,
    }
