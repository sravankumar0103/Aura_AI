"""Facial emotion recognition via the FER+ ONNX model.

Small (~34MB) and fast on CPU. If the model can't be downloaded, the service
degrades gracefully to "neutral" so the rest of the app keeps working.
"""
from __future__ import annotations

import threading
import urllib.request
from pathlib import Path

import cv2
import numpy as np

from ..config import DATA_DIR

_MODEL_URL = (
    "https://github.com/onnx/models/raw/main/validated/vision/"
    "body_analysis/emotion_ferplus/model/emotion-ferplus-8.onnx"
)
_MODEL_PATH = DATA_DIR / "emotion-ferplus-8.onnx"

# FER+ output order.
EMOTIONS = [
    "neutral", "happy", "surprise", "sad",
    "angry", "disgust", "fear", "contempt",
]
# Emotions we treat as "needs encouragement".
NEGATIVE = {"sad", "angry", "fear", "disgust"}
POSITIVE = {"happy", "surprise"}

_lock = threading.Lock()


class EmotionEngine:
    def __init__(self) -> None:
        self._sess = None
        self._input_name: str | None = None
        self._available: bool | None = None

    def _download_model(self) -> bool:
        if _MODEL_PATH.exists() and _MODEL_PATH.stat().st_size > 0:
            return True
        try:
            print("[emotion] downloading FER+ model ...")
            urllib.request.urlretrieve(_MODEL_URL, _MODEL_PATH)
            return _MODEL_PATH.exists()
        except Exception as e:  # noqa: BLE001
            print(f"[emotion] model download failed ({e}); emotions disabled.")
            return False

    def _ensure_loaded(self) -> bool:
        if self._available is not None:
            return self._available
        with _lock:
            if self._available is not None:
                return self._available
            if not self._download_model():
                self._available = False
                return False
            import onnxruntime as ort

            self._sess = ort.InferenceSession(
                str(_MODEL_PATH), providers=["CPUExecutionProvider"]
            )
            self._input_name = self._sess.get_inputs()[0].name
            self._available = True
            return True

    def predict(self, face_bgr: np.ndarray) -> tuple[str, float]:
        """Return (emotion_label, confidence) for a cropped face image."""
        if face_bgr is None or face_bgr.size == 0 or not self._ensure_loaded():
            return "neutral", 0.0
        gray = cv2.cvtColor(face_bgr, cv2.COLOR_BGR2GRAY)
        gray = cv2.resize(gray, (64, 64)).astype(np.float32)
        tensor = gray.reshape(1, 1, 64, 64)
        logits = self._sess.run(None, {self._input_name: tensor})[0][0]
        exp = np.exp(logits - np.max(logits))
        probs = exp / exp.sum()
        idx = int(np.argmax(probs))
        return EMOTIONS[idx], float(probs[idx])

    def predict_from_bbox(
        self, frame_bgr: np.ndarray, bbox: tuple[int, int, int, int]
    ) -> tuple[str, float]:
        x1, y1, x2, y2 = bbox
        h, w = frame_bgr.shape[:2]
        # Small margin around the detected box.
        mx, my = int((x2 - x1) * 0.1), int((y2 - y1) * 0.1)
        x1, y1 = max(0, x1 - mx), max(0, y1 - my)
        x2, y2 = min(w, x2 + mx), min(h, y2 + my)
        crop = frame_bgr[y1:y2, x1:x2]
        return self.predict(crop)


def sentiment(emotion: str) -> str:
    if emotion in POSITIVE:
        return "positive"
    if emotion in NEGATIVE:
        return "negative"
    return "neutral"


emotion_engine = EmotionEngine()
