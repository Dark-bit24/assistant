"""State synchronization routes for authenticated LifeOS clients."""
import json
from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.core.database import get_db
from app.models.user import User, UserDataSnapshot

router = APIRouter(prefix="/sync", tags=["sync"])


class SyncPushRequest(BaseModel):
    data: dict[str, Any]


@router.get("")
def pull_snapshot(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    snap = db.query(UserDataSnapshot).filter(UserDataSnapshot.user_id == current_user.id).first()
    if snap is None:
        return {"data": None, "updatedAt": None}
    return {
        "data": json.loads(snap.payload_json),
        "updatedAt": snap.updated_at.isoformat() if snap.updated_at else None,
    }


@router.put("")
def push_snapshot(
    payload: SyncPushRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    snap = db.query(UserDataSnapshot).filter(UserDataSnapshot.user_id == current_user.id).first()
    serialized = json.dumps(payload.data)
    if snap is None:
        snap = UserDataSnapshot(user_id=current_user.id, payload_json=serialized)
        db.add(snap)
    else:
        snap.payload_json = serialized
    db.commit()
    db.refresh(snap)
    return {"updatedAt": snap.updated_at.isoformat() if snap.updated_at else None}
