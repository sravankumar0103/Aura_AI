"""Shared image helpers: decode base64/JPEG bytes to OpenCV BGR arrays."""
from __future__ import annotations

import base64

import cv2
import numpy as np


def bytes_to_bgr(data: bytes) -> np.ndarray | None:
    arr = np.frombuffer(data, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    return img


def dataurl_to_bgr(data_url: str) -> np.ndarray | None:
    """Accept a full data URL ('data:image/jpeg;base64,...') or raw base64."""
    if "," in data_url:
        data_url = data_url.split(",", 1)[1]
    try:
        raw = base64.b64decode(data_url)
    except Exception:  # noqa: BLE001
        return None
    return bytes_to_bgr(raw)
