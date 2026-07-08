"""Load enrolled face embeddings from the DB into the in-memory match index."""
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import FaceEmbedding
from .face_engine import bytes_to_embedding, face_engine


def reload_index(db: Session) -> int:
    rows = db.execute(
        select(FaceEmbedding.user_id, FaceEmbedding.embedding)
    ).all()
    pairs = [(uid, bytes_to_embedding(blob)) for uid, blob in rows]
    face_engine.rebuild_index(pairs)
    return len(pairs)
