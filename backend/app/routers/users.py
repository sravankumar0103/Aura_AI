"""User registration & enrollment endpoints."""
from __future__ import annotations

import uuid
from pathlib import Path

import cv2
from fastapi import APIRouter, Depends, Form, HTTPException, UploadFile, File
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import FACES_DIR
from ..database import get_db
from ..imaging import bytes_to_bgr
from ..models import FaceEmbedding, User
from ..schemas import RegisterResult, UserOut
from ..services.face_engine import embedding_to_bytes, face_engine
from ..services.indexing import reload_index

router = APIRouter(prefix="/api/users", tags=["users"])


@router.get("", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db)):
    return db.execute(select(User).order_by(User.created_at.desc())).scalars().all()


@router.post("/register", response_model=RegisterResult)
async def register(
    name: str = Form(...),
    employee_id: str = Form(...),
    email: str | None = Form(None),
    role: str = Form("member"),
    department: str | None = Form(None),
    is_admin: bool = Form(False),
    images: list[UploadFile] = File(...),
    db: Session = Depends(get_db),
):
    """Enroll a new user with one or more face images."""
    existing = db.execute(
        select(User).where(User.employee_id == employee_id)
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(400, f"Employee ID '{employee_id}' is already registered.")
    if not images:
        raise HTTPException(400, "At least one face image is required.")

    user = User(
        name=name.strip(),
        employee_id=employee_id.strip(),
        email=email,
        role=role,
        department=department,
        is_admin=is_admin,
    )
    db.add(user)
    db.flush()  # get user.id without committing yet

    enrolled = 0
    for up in images:
        raw = await up.read()
        bgr = bytes_to_bgr(raw)
        if bgr is None:
            continue
        face = face_engine.embed_single(bgr)
        if face is None:
            continue  # no face found in this image
        # Save a cropped face image for the record.
        x1, y1, x2, y2 = face.bbox
        crop = bgr[max(0, y1):y2, max(0, x1):x2]
        fname = f"{user.employee_id}_{uuid.uuid4().hex[:8]}.jpg"
        fpath = FACES_DIR / fname
        cv2.imwrite(str(fpath), crop if crop.size else bgr)
        db.add(
            FaceEmbedding(
                user_id=user.id,
                embedding=embedding_to_bytes(face.embedding),
                image_path=fname,
            )
        )
        enrolled += 1

    if enrolled == 0:
        db.rollback()
        raise HTTPException(
            422, "No face could be detected in the provided image(s). Try again with a clear, front-facing photo."
        )

    db.commit()
    db.refresh(user)
    reload_index(db)  # make the new user recognizable immediately
    return RegisterResult(
        user=UserOut.model_validate(user),
        faces_enrolled=enrolled,
        message=f"{user.name} enrolled with {enrolled} face image(s).",
    )


@router.delete("/{user_id}")
def delete_user(user_id: int, db: Session = Depends(get_db)):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(404, "User not found.")
    # Remove stored face images from disk.
    for face in user.faces:
        p = Path(FACES_DIR) / face.image_path
        if p.exists():
            p.unlink(missing_ok=True)
    db.delete(user)
    db.commit()
    reload_index(db)
    return {"deleted": user_id}
