"""Aggregate queries for the dashboard and admin analytics."""
from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..models import Attendance, GreetingLog, User


def dashboard_stats(db: Session, day: date | None = None) -> dict:
    day = day or date.today()
    rows = db.execute(
        select(Attendance).where(Attendance.day == day)
    ).scalars().all()

    total_users = db.execute(select(func.count(User.id))).scalar_one()
    present = len(rows)
    active = sum(1 for r in rows if r.check_out is None)
    overtime = sum(1 for r in rows if r.status == "overtime")
    full_time = sum(1 for r in rows if r.status == "full_time")
    early = sum(1 for r in rows if r.status == "early_leave")
    completed = [r for r in rows if r.check_out is not None]
    avg_hours = (
        sum(r.worked_seconds for r in completed) / 3600.0 / len(completed)
        if completed else 0.0
    )
    return {
        "total_users": total_users,
        "present_today": present,
        "active_now": active,
        "overtime_today": overtime,
        "full_time_today": full_time,
        "early_leave_today": early,
        "avg_hours_today": round(avg_hours, 2),
    }


def _hours(r: Attendance) -> float:
    if r.check_out:
        return round(r.worked_seconds / 3600.0, 2)
    # Still active — live elapsed.
    return round((datetime.now() - r.check_in).total_seconds() / 3600.0, 2)


def attendance_for_day(db: Session, day: date | None = None) -> list[dict]:
    day = day or date.today()
    rows = db.execute(
        select(Attendance, User)
        .join(User, User.id == Attendance.user_id)
        .where(Attendance.day == day)
        .order_by(Attendance.check_in.desc())
    ).all()
    out = []
    for att, user in rows:
        out.append({
            "user_id": user.id,
            "name": user.name,
            "employee_id": user.employee_id,
            "department": user.department,
            "role": user.role,
            "check_in": att.check_in.isoformat(),
            "check_out": att.check_out.isoformat() if att.check_out else None,
            "check_in_emotion": att.check_in_emotion,
            "check_out_emotion": att.check_out_emotion,
            "hours": _hours(att),
            "status": "active" if att.check_out is None else att.status,
        })
    return out


def recent_activity(db: Session, limit: int = 30) -> list[dict]:
    rows = db.execute(
        select(GreetingLog, User)
        .outerjoin(User, User.id == GreetingLog.user_id)
        .order_by(GreetingLog.created_at.desc())
        .limit(limit)
    ).all()
    return [{
        "name": user.name if user else "Group",
        "kind": g.kind,
        "emotion": g.emotion,
        "text": g.text,
        "at": g.created_at.isoformat(),
    } for g, user in rows]


def leaderboard(db: Session, days: int = 30) -> list[dict]:
    """Users ranked by total hours over the recent period (participation)."""
    rows = db.execute(
        select(
            User.id, User.name, User.department,
            func.count(Attendance.id).label("days"),
            func.coalesce(func.sum(Attendance.worked_seconds), 0).label("secs"),
        )
        .join(Attendance, Attendance.user_id == User.id)
        .group_by(User.id)
        .order_by(func.sum(Attendance.worked_seconds).desc())
    ).all()
    return [{
        "user_id": r.id,
        "name": r.name,
        "department": r.department,
        "days_present": r.days,
        "total_hours": round((r.secs or 0) / 3600.0, 1),
    } for r in rows]
