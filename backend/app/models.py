"""Database models for Aura_AI."""
from datetime import datetime, date

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    LargeBinary,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    employee_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(128), index=True)
    email: Mapped[str | None] = mapped_column(String(128), nullable=True)
    role: Mapped[str] = mapped_column(String(64), default="member")  # member / student / employee
    department: Mapped[str | None] = mapped_column(String(128), nullable=True)
    is_admin: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    faces: Mapped[list["FaceEmbedding"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    attendances: Mapped[list["Attendance"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class FaceEmbedding(Base):
    """One enrolled face image + its ArcFace embedding for a user."""

    __tablename__ = "face_embeddings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    embedding: Mapped[bytes] = mapped_column(LargeBinary)  # float32 vector, raw bytes
    image_path: Mapped[str] = mapped_column(String(256))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user: Mapped["User"] = relationship(back_populates="faces")


class Attendance(Base):
    """One attendance record per user per day (check-in + optional check-out)."""

    __tablename__ = "attendance"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    day: Mapped[date] = mapped_column(Date, index=True)

    check_in: Mapped[datetime] = mapped_column(DateTime)
    check_out: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    check_in_emotion: Mapped[str | None] = mapped_column(String(32), nullable=True)
    check_out_emotion: Mapped[str | None] = mapped_column(String(32), nullable=True)

    worked_seconds: Mapped[int] = mapped_column(Integer, default=0)
    # present / full_time / overtime / early_leave
    status: Mapped[str] = mapped_column(String(32), default="present")

    user: Mapped["User"] = relationship(back_populates="attendances")


class GreetingLog(Base):
    """Every greeting Aura spoke — useful for the admin activity feed."""

    __tablename__ = "greeting_log"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    kind: Mapped[str] = mapped_column(String(16))  # check_in / check_out / group
    emotion: Mapped[str | None] = mapped_column(String(32), nullable=True)
    text: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, index=True)


class GroupSighting(Base):
    """A set of people seen arriving together — feeds friend-group detection."""

    __tablename__ = "group_sightings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    # Sorted, comma-joined user ids, e.g. "3,7,12" — the group signature.
    signature: Mapped[str] = mapped_column(String(256), index=True)
    day: Mapped[date] = mapped_column(Date, index=True)
    size: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
