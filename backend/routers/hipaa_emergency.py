"""HIPAA Emergency Access API — break-glass with mandatory justification."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from auth import get_current_user
from models.emergency_access import EmergencyAccessLog
from pydantic import BaseModel
from typing import Any, List, Optional
import logging
import uuid

logger = logging.getLogger("hipaa_emergency")
router = APIRouter(tags=["HIPAA Emergency Access"])


class EmergencyAccessRequest(BaseModel):
    patient_id: str
    reason: str  # Mandatory justification


class EmergencyAccessResponse(BaseModel):
    id: Any
    patient_id: Any
    accessed_at: Any
    reason: str
    reviewed: bool
    class Config:
        from_attributes = True


def _uid(user):
    return user.get("id") if isinstance(user, dict) else getattr(user, "id", None)


def _is_admin(user) -> bool:
    """The app's own admins (scaffold_crud.is_admin); without it, an admin role."""
    try:
        import scaffold_crud as _sc
        return bool(_sc.is_admin(user))
    except Exception:
        role = str((user.get("role") if isinstance(user, dict) else getattr(user, "role", "")) or "").lower()
        return "admin" in role


def _is_staff(user) -> bool:
    """Staff and admins: the rule the routers scope rows by (scaffold_crud.sees_all,
    the frontend's isStaff). Without scaffold_crud, admins only (fail closed)."""
    try:
        import scaffold_crud as _sc
        return bool(_sc.sees_all(user))
    except Exception:
        return _is_admin(user)


def require_admin(current_user=Depends(get_current_user)):
    if not _is_admin(current_user):
        raise HTTPException(status_code=403, detail="Admins only")
    return current_user


def require_staff(current_user=Depends(get_current_user)):
    if not _is_staff(current_user):
        raise HTTPException(status_code=403, detail="Staff only")
    return current_user


@router.post("/access", response_model=EmergencyAccessResponse, status_code=201)
async def emergency_access(
    data: EmergencyAccessRequest,
    db: Session = Depends(get_db),
    current_user=Depends(require_staff),
):
    """Break-glass (staff only): access patient data in emergency. Bypasses role restrictions.
    HEAVILY LOGGED and flagged for mandatory review.
    """
    if not data.reason or len(data.reason.strip()) < 10:
        raise HTTPException(400, "Emergency access requires a detailed justification (min 10 chars)")

    log = EmergencyAccessLog(
        user_id=str(_uid(current_user)),
        patient_id=data.patient_id,
        reason=data.reason.strip(),
    )
    db.add(log)
    db.commit()
    db.refresh(log)

    logger.critical(
        "EMERGENCY_ACCESS: user=%s patient=%s reason=%s",
        _uid(current_user), data.patient_id, data.reason[:100],
    )
    return log


@router.get("/pending-reviews", response_model=List[EmergencyAccessResponse])
async def list_pending_reviews(
    db: Session = Depends(get_db),
    current_user=Depends(require_admin),
):
    """List emergency accesses pending review (admin only)."""
    return (
        db.query(EmergencyAccessLog)
        .filter(EmergencyAccessLog.reviewed == False)
        .order_by(EmergencyAccessLog.accessed_at.desc())
        .limit(100).all()
    )


@router.post("/review/{access_id}")
async def review_emergency_access(
    access_id: str,
    outcome: str = "approved",
    db: Session = Depends(get_db),
    current_user=Depends(require_admin),
):
    """Admin reviews an emergency access event (admin only)."""
    from datetime import datetime
    try:
        key = uuid.UUID(str(access_id))
    except ValueError:
        raise HTTPException(404, "Emergency access log not found")
    log = db.query(EmergencyAccessLog).filter(EmergencyAccessLog.id == key).first()
    if not log:
        raise HTTPException(404, "Emergency access log not found")
    log.reviewed = True
    log.reviewed_by = str(_uid(current_user))
    log.reviewed_at = datetime.utcnow()
    log.review_outcome = outcome
    db.commit()
    return {"status": "reviewed", "outcome": outcome}
