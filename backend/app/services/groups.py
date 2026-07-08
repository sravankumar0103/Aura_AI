"""Friend-group detection from co-occurrence of check-ins."""
from __future__ import annotations

from collections import Counter
from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..models import GroupSighting, User


def signature(user_ids: list[int]) -> str:
    return ",".join(str(i) for i in sorted(set(user_ids)))


def record_sighting(db: Session, user_ids: list[int], day: date | None = None) -> None:
    """Log that this set of people arrived together today."""
    ids = sorted(set(user_ids))
    if len(ids) < 2:
        return
    day = day or date.today()
    sig = signature(ids)
    exists = db.execute(
        select(GroupSighting).where(
            GroupSighting.signature == sig, GroupSighting.day == day
        )
    ).scalar_one_or_none()
    if exists:
        return
    db.add(GroupSighting(signature=sig, day=day, size=len(ids)))
    db.commit()


def is_friend_group(db: Session, user_ids: list[int]) -> bool:
    """True if this exact set has arrived together on >= friend_group_min_days days."""
    ids = sorted(set(user_ids))
    if len(ids) < 2:
        return False
    sig = signature(ids)
    days = db.execute(
        select(GroupSighting.day).where(GroupSighting.signature == sig)
    ).scalars().all()
    return len(set(days)) >= settings.friend_group_min_days


def known_friend_groups(db: Session) -> list[dict]:
    """Return all detected friend groups with member names and day counts."""
    rows = db.execute(select(GroupSighting.signature, GroupSighting.day)).all()
    by_sig: dict[str, set] = {}
    for sig, day in rows:
        by_sig.setdefault(sig, set()).add(day)

    id_to_name = {
        u.id: u.name for u in db.execute(select(User)).scalars().all()
    }
    groups = []
    for sig, days in by_sig.items():
        if len(days) < settings.friend_group_min_days:
            continue
        ids = [int(x) for x in sig.split(",")]
        groups.append({
            "member_ids": ids,
            "members": [id_to_name.get(i, f"#{i}") for i in ids],
            "days_together": len(days),
            "size": len(ids),
        })
    groups.sort(key=lambda g: g["days_together"], reverse=True)
    return groups
