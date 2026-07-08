"""Real-time kiosk WebSocket: receives webcam frames, returns recognition +
emotion + greeting results."""
from __future__ import annotations

import asyncio
import json

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from ..database import SessionLocal
from ..imaging import bytes_to_bgr, dataurl_to_bgr
from ..services.pipeline import KioskSession

router = APIRouter(tags=["recognition"])


def _process(session: KioskSession, frame, mode: str) -> dict:
    db = SessionLocal()
    try:
        return session.process(db, frame, mode)
    finally:
        db.close()


@router.websocket("/ws/kiosk")
async def kiosk_ws(ws: WebSocket):
    await ws.accept()
    session = KioskSession()
    mode = "in"
    try:
        while True:
            msg = await ws.receive()
            if msg.get("type") == "websocket.disconnect":
                break

            frame = None
            if msg.get("bytes") is not None:
                frame = bytes_to_bgr(msg["bytes"])
            elif msg.get("text") is not None:
                try:
                    obj = json.loads(msg["text"])
                except json.JSONDecodeError:
                    continue
                if obj.get("type") == "mode":
                    mode = obj.get("mode", "in")
                    continue
                if obj.get("type") == "frame":
                    mode = obj.get("mode", mode)
                    frame = dataurl_to_bgr(obj.get("image", ""))

            if frame is None:
                await ws.send_json({"faces": [], "events": [], "group": None})
                continue

            # Run the heavy CPU work off the event loop.
            result = await asyncio.to_thread(_process, session, frame, mode)
            await ws.send_json(result)
    except WebSocketDisconnect:
        pass
    except Exception as e:  # noqa: BLE001
        print(f"[kiosk_ws] error: {e}")
