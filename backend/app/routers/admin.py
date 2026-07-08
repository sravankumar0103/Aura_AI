"""Admin analytics endpoints (protected) + public dashboard endpoints."""
from __future__ import annotations

import hashlib
from datetime import date

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..schemas import AdminLogin
from ..services import analytics
from ..services.groups import known_friend_groups

router = APIRouter(prefix="/api", tags=["admin"])


def _admin_token() -> str:
    return hashlib.sha256(
        f"{settings.admin_password}:{settings.jwt_secret}".encode()
    ).hexdigest()


def require_admin(x_admin_token: str | None = Header(None)):
    if x_admin_token != _admin_token():
        raise HTTPException(401, "Admin authentication required.")
    return True


# ----------------------------- Auth ----------------------------------- #
@router.post("/admin/login")
def admin_login(body: AdminLogin):
    if body.password != settings.admin_password:
        raise HTTPException(401, "Incorrect admin password.")
    return {"token": _admin_token()}


# ------------------------- Public dashboard --------------------------- #
@router.get("/stats")
def public_stats(db: Session = Depends(get_db)):
    return analytics.dashboard_stats(db)


@router.get("/today")
def today(db: Session = Depends(get_db)):
    return analytics.attendance_for_day(db)


@router.get("/activity")
def activity(db: Session = Depends(get_db)):
    return analytics.recent_activity(db, limit=20)


# ---------------------------- Admin only ------------------------------ #
@router.get("/admin/stats", dependencies=[Depends(require_admin)])
def admin_stats(db: Session = Depends(get_db)):
    return analytics.dashboard_stats(db)


@router.get("/admin/attendance", dependencies=[Depends(require_admin)])
def admin_attendance(day: str | None = None, db: Session = Depends(get_db)):
    d = date.fromisoformat(day) if day else None
    return analytics.attendance_for_day(db, d)


@router.get("/admin/leaderboard", dependencies=[Depends(require_admin)])
def admin_leaderboard(db: Session = Depends(get_db)):
    return analytics.leaderboard(db)


@router.get("/admin/friend-groups", dependencies=[Depends(require_admin)])
def admin_friend_groups(db: Session = Depends(get_db)):
    return known_friend_groups(db)


@router.get("/admin/activity", dependencies=[Depends(require_admin)])
def admin_activity(db: Session = Depends(get_db)):
    return analytics.recent_activity(db, limit=50)
