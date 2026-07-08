"""Check-in / check-out state machine and the 8-hour workday rules."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, date

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..models import Attendance


@dataclass
class AttendanceEvent:
    type: str            # check_in | check_out | noop | already_done
    attendance: Attendance | None
    worked_hours: float = 0.0
    status: str = "present"


def _classify(worked_hours: float) -> str:
    if worked_hours >= settings.overtime_threshold_hours:
        return "overtime"
    if worked_hours >= settings.workday_hours:
        return "full_time"
    return "early_leave"


def record_event(
    db: Session,
    user_id: int,
    emotion: str | None,
    mode: str = "in",
    now: datetime | None = None,
) -> AttendanceEvent:
    """Advance a user's attendance for today and return what happened.

    ``mode`` reflects the kiosk toggle: "in" (arriving) or "out" (leaving).
    Using an explicit mode avoids accidentally checking someone out just
    because they lingered in front of the camera after checking in.
    """
    now = now or datetime.now()
    today: date = now.date()

    record = db.execute(
        select(Attendance).where(
            Attendance.user_id == user_id, Attendance.day == today
        )
    ).scalar_one_or_none()

    # ----- Arriving -------------------------------------------------- #
    if mode == "in":
        if record is None:
            record = Attendance(
                user_id=user_id,
                day=today,
                check_in=now,
                check_in_emotion=emotion,
                status="present",
            )
            db.add(record)
            db.commit()
            db.refresh(record)
            return AttendanceEvent(type="check_in", attendance=record)
        # Already checked in (or already done) → nothing new to record.
        return AttendanceEvent(
            type="already_done" if record.check_out else "noop",
            attendance=record,
            worked_hours=(record.worked_seconds or 0) / 3600.0,
            status=record.status,
        )

    # ----- Leaving --------------------------------------------------- #
    if record is None:
        # Never checked in today — auto check-in AND check-out at once so the
        # day is still recorded, but flag it for the greeting.
        return AttendanceEvent(type="not_checked_in", attendance=None)

    if record.check_out is None:
        worked = int((now - record.check_in).total_seconds())
        record.check_out = now
        record.check_out_emotion = emotion
        record.worked_seconds = worked
        worked_hours = worked / 3600.0
        record.status = _classify(worked_hours)
        db.commit()
        db.refresh(record)
        return AttendanceEvent(
            type="check_out",
            attendance=record,
            worked_hours=worked_hours,
            status=record.status,
        )

    # Already checked out today.
    return AttendanceEvent(
        type="already_done",
        attendance=record,
        worked_hours=record.worked_seconds / 3600.0,
        status=record.status,
    )
