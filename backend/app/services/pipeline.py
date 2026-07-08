"""End-to-end kiosk pipeline: frame -> faces -> emotion -> attendance -> greeting.

A ``KioskSession`` is created per WebSocket connection and holds small amounts
of debounce state so the same greeting isn't spoken on every single frame.
"""
from __future__ import annotations

import time

import numpy as np
from sqlalchemy.orm import Session

from ..models import GreetingLog, User
from . import greeter
from .attendance import AttendanceEvent, record_event
from .emotion import emotion_engine
from .face_engine import face_engine
from .groups import is_friend_group, record_sighting

# How long (seconds) before the same person can be greeted again.
_GREET_COOLDOWN = 30.0


class KioskSession:
    def __init__(self) -> None:
        self._last_greet: dict[int, float] = {}

    def _can_greet(self, user_id: int, now: float) -> bool:
        last = self._last_greet.get(user_id, 0.0)
        if now - last >= _GREET_COOLDOWN:
            self._last_greet[user_id] = now
            return True
        return False

    def process(self, db: Session, frame_bgr: np.ndarray, mode: str = "in") -> dict:
        now = time.time()
        faces = face_engine.match_faces(face_engine.detect(frame_bgr))

        rendered_faces: list[dict] = []
        checkins: list[tuple[User, str]] = []   # people who just checked in this frame
        events: list[dict] = []

        for f in faces:
            emotion, econf = emotion_engine.predict_from_bbox(frame_bgr, f.bbox)
            user = db.get(User, f.user_id) if f.user_id else None
            rendered_faces.append({
                "box": list(f.bbox),
                "known": user is not None,
                "user_id": f.user_id,
                "name": user.name if user else "Unknown",
                "emotion": emotion,
                "score": round(f.score, 3),
            })
            if user is None:
                continue

            ev = record_event(db, user.id, emotion, mode=mode)
            if ev.type == "check_in":
                checkins.append((user, emotion))
            elif ev.type == "check_out" and self._can_greet(user.id, now):
                text = greeter.greet_checkout(
                    user.name, emotion, ev.worked_hours, ev.status
                )
                self._log(db, user.id, "check_out", emotion, text)
                events.append(self._event("check_out", user, emotion, text, ev))
            elif ev.type == "not_checked_in" and self._can_greet(user.id, now):
                text = f"Hi {user.name}, I don't see a check-in from you today. Did you forget to check in this morning?"
                events.append({
                    "type": "not_checked_in", "name": user.name,
                    "emotion": emotion, "greeting": text,
                })

        group = self._handle_checkins(db, checkins, events, now)
        return {"faces": rendered_faces, "events": events, "group": group, "ts": now}

    # ------------------------------------------------------------------ #
    def _handle_checkins(self, db, checkins, events, now) -> dict | None:
        # Filter to people we're allowed to greet right now.
        fresh = [(u, e) for u, e in checkins if self._can_greet(u.id, now)]
        if not fresh:
            return None

        if len(fresh) >= 2:
            ids = [u.id for u, _ in fresh]
            record_sighting(db, ids)
            friends = is_friend_group(db, ids)
            text = greeter.greet_group([(u.name, e) for u, e in fresh], friends)
            self._log(db, None, "group", None, text)
            for u, e in fresh:
                events.append(self._event("check_in", u, e, None, None))
            return {
                "greeting": text,
                "members": [u.name for u, _ in fresh],
                "emotions": [e for _, e in fresh],
                "friends": friends,
            }

        # Single check-in.
        u, e = fresh[0]
        text = greeter.greet_checkin(u.name, e)
        self._log(db, u.id, "check_in", e, text)
        events.append(self._event("check_in", u, e, text, None))
        return None

    @staticmethod
    def _event(kind, user, emotion, text, ev: AttendanceEvent | None) -> dict:
        return {
            "type": kind,
            "name": user.name,
            "user_id": user.id,
            "emotion": emotion,
            "greeting": text,
            "worked_hours": round(ev.worked_hours, 2) if ev else None,
            "status": ev.status if ev else "present",
        }

    @staticmethod
    def _log(db, user_id, kind, emotion, text) -> None:
        db.add(GreetingLog(user_id=user_id, kind=kind, emotion=emotion, text=text))
        db.commit()
