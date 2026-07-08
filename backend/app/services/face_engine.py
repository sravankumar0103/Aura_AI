"""Face detection + recognition using InsightFace (ArcFace embeddings).

The engine keeps an in-memory index of all enrolled embeddings so matching a
live face is a single vectorized dot-product against every known face — fast
enough to run on every frame on CPU.
"""
from __future__ import annotations

import threading
from dataclasses import dataclass

import numpy as np

from ..config import settings

_lock = threading.Lock()


@dataclass
class DetectedFace:
    bbox: tuple[int, int, int, int]  # x1, y1, x2, y2
    embedding: np.ndarray            # L2-normalized float32, shape (512,)
    det_score: float
    # Filled in by the matcher:
    user_id: int | None = None
    score: float = 0.0


class FaceEngine:
    """Lazily-loaded InsightFace wrapper + in-memory embedding index."""

    def __init__(self) -> None:
        self._app = None
        self._ids: list[int] = []          # user_id per row in _matrix
        self._matrix: np.ndarray | None = None  # shape (N, 512)

    # ------------------------------------------------------------------ #
    # Model loading
    # ------------------------------------------------------------------ #
    def _ensure_loaded(self):
        if self._app is not None:
            return
        with _lock:
            if self._app is not None:
                return
            from insightface.app import FaceAnalysis

            app = FaceAnalysis(
                name="buffalo_l",
                providers=["CPUExecutionProvider"],
                allowed_modules=["detection", "recognition"],
            )
            app.prepare(ctx_id=-1, det_size=(settings.det_size, settings.det_size))
            self._app = app

    # ------------------------------------------------------------------ #
    # Detection + embedding
    # ------------------------------------------------------------------ #
    def detect(self, bgr: np.ndarray) -> list[DetectedFace]:
        """Detect faces in a BGR image and return embeddings, best-to-worst."""
        self._ensure_loaded()
        faces = self._app.get(bgr)
        out: list[DetectedFace] = []
        for f in faces:
            emb = np.asarray(f.normed_embedding, dtype=np.float32)
            x1, y1, x2, y2 = (int(v) for v in f.bbox)
            out.append(
                DetectedFace(
                    bbox=(x1, y1, x2, y2),
                    embedding=emb,
                    det_score=float(f.det_score),
                )
            )
        # Largest faces first (closest to camera / most important).
        out.sort(key=lambda d: (d.bbox[2] - d.bbox[0]) * (d.bbox[3] - d.bbox[1]), reverse=True)
        return out

    def embed_single(self, bgr: np.ndarray) -> DetectedFace | None:
        """Detect the single most prominent face (used during registration)."""
        faces = self.detect(bgr)
        return faces[0] if faces else None

    # ------------------------------------------------------------------ #
    # In-memory index
    # ------------------------------------------------------------------ #
    def rebuild_index(self, rows: list[tuple[int, np.ndarray]]) -> None:
        """Rebuild the matching index from (user_id, embedding) pairs."""
        with _lock:
            if rows:
                self._ids = [uid for uid, _ in rows]
                self._matrix = np.vstack([e for _, e in rows]).astype(np.float32)
            else:
                self._ids = []
                self._matrix = None

    def match(self, embedding: np.ndarray) -> tuple[int | None, float]:
        """Return (user_id, cosine_similarity) of the best match, or (None, 0)."""
        if self._matrix is None or len(self._ids) == 0:
            return None, 0.0
        # Embeddings are L2-normalized, so dot product == cosine similarity.
        sims = self._matrix @ embedding
        idx = int(np.argmax(sims))
        score = float(sims[idx])
        if score < settings.recognition_threshold:
            return None, score
        return self._ids[idx], score

    def match_faces(self, faces: list[DetectedFace]) -> list[DetectedFace]:
        for f in faces:
            f.user_id, f.score = self.match(f.embedding)
        return faces


# Helpers to (de)serialize embeddings for the DB.
def embedding_to_bytes(emb: np.ndarray) -> bytes:
    return np.asarray(emb, dtype=np.float32).tobytes()


def bytes_to_embedding(b: bytes) -> np.ndarray:
    return np.frombuffer(b, dtype=np.float32)


face_engine = FaceEngine()
