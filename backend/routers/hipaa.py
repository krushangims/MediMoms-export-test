"""HIPAA Disclosures API — patients view their PHI access history."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from database import get_db
from auth import get_current_user
from models.phi_disclosures import PHIDisclosureLog
from pydantic import BaseModel
from typing import Any, List, Optional
from datetime import datetime

router = APIRouter(tags=["HIPAA Compliance"])


class DisclosureResponse(BaseModel):
    id: Any
    disclosed_to: str
    disclosure_date: Any
    purpose: str
    phi_types: Optional[str] = None
    method: Optional[str] = None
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


def _own_patient_ids(db, user) -> set:
    """The ids a customer's own record goes by, in ONE id space: with a
    patients table (id + user_id), only the patients.id rows whose user_id is
    this account; with none, the account id. Never both: users.id 7 and
    patients.id 7 are different people, and mixing them let a patient read
    another patient's access log (security review, 2026-12-10)."""
    uid = _uid(user)
    if uid is None:
        return set()
    from database import Base
    table = Base.metadata.tables.get("patients")
    if table is None or "id" not in table.c or "user_id" not in table.c:
        return {str(uid)}
    try:
        from sqlalchemy import Integer, select
        key = int(uid) if isinstance(table.c.user_id.type, Integer) else str(uid)
        return {str(v) for v in db.execute(select(table.c.id).where(table.c.user_id == key)).scalars().all()}
    except Exception:
        db.rollback()
        return set()  # fail closed


@router.get("/my-disclosures", response_model=List[DisclosureResponse])
async def get_my_disclosures(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Patient views accounting of all PHI disclosures (HIPAA § 164.528)."""
    return (
        db.query(PHIDisclosureLog)
        .filter(PHIDisclosureLog.patient_id.in_(sorted(_own_patient_ids(db, current_user))))
        .order_by(PHIDisclosureLog.disclosure_date.desc())
        .offset(skip).limit(limit).all()
    )


@router.get("/access-log/{patient_id}", response_model=List[DisclosureResponse])
async def get_patient_access_log(
    patient_id: str,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """PHI access log of one patient. Staff and admins read any patient's;
    a patient only their own record's (403 otherwise)."""
    if not _is_staff(current_user) and str(patient_id) not in _own_patient_ids(db, current_user):
        raise HTTPException(status_code=403, detail="You can only see the access log of your own record")
    return (
        db.query(PHIDisclosureLog)
        .filter(PHIDisclosureLog.patient_id == patient_id)
        .order_by(PHIDisclosureLog.disclosure_date.desc())
        .limit(100).all()
    )
