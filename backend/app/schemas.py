"""Pydantic request/response schemas."""
from datetime import datetime, date

from pydantic import BaseModel, ConfigDict


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    employee_id: str
    name: str
    email: str | None = None
    role: str
    department: str | None = None
    is_admin: bool
    created_at: datetime


class RegisterResult(BaseModel):
    user: UserOut
    faces_enrolled: int
    message: str


class AttendanceRow(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    user_id: int
    day: date
    check_in: datetime
    check_out: datetime | None
    check_in_emotion: str | None
    check_out_emotion: str | None
    worked_seconds: int
    status: str


class AdminLogin(BaseModel):
    password: str


class DashboardStats(BaseModel):
    total_users: int
    present_today: int
    active_now: int          # checked in, not yet out
    overtime_today: int
    full_time_today: int
    early_leave_today: int
    avg_hours_today: float
