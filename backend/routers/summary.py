"""
Auto-generated CRUD router for summary.
Generated from API contract to match frontend expectations.
"""

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from database import get_db
from auth import get_current_user
import scaffold_crud as crud


def _role_screens_only(current_user = Depends(get_current_user)):
    """Refused when only screens hidden from this staff role call summary."""
    crud.refuse_other_roles_screens("summary", current_user)


router = APIRouter(dependencies=[Depends(_role_screens_only)])


# Import model — graceful fallback if not found
try:
    from models import Summary
except ImportError:
    try:
        from models.summary import Summary
    except ImportError:
        # Create a minimal in-memory model so the router doesn't crash
        from sqlalchemy import Column, Integer, String, DateTime, func
        from database import Base
        class Summary(Base):
            __tablename__ = "summary"
            id = Column(Integer, primary_key=True, index=True)
            name = Column(String, default="")
            status = Column(String, default="active")
            created_at = Column(DateTime(timezone=True), server_default=func.now())

@router.get("/")
@crud.own_rows
def list_items(request: Request, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    """List summary (?page, ?limit, ?search, ?status, ?sort, ?order)."""
    return crud.list_rows(db, Summary, request.query_params, current_user)


@router.get("/{item_id:int}")
@crud.own_rows
def get_item(item_id: int, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    """Get summary by ID (someone else's row is a 404 to a customer)."""
    item = crud.scoped(db.query(Summary), Summary, current_user).filter(Summary.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Summary not found")
    return crud.row_out(db, item)


@router.post("/", status_code=201)
@crud.own_rows
def create_item(data: dict, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    """Create a new summary entry."""
    return crud.create_row(db, Summary, data, current_user)


@router.put("/{item_id:int}")
@crud.own_rows
def update_item(item_id: int, data: dict, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    """Update a summary entry."""
    return crud.update_row(db, Summary, item_id, data, current_user)


@router.delete("/{item_id:int}")
@crud.own_rows
def delete_item(item_id: int, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    """Delete a summary entry."""
    return crud.delete_row(db, Summary, item_id, current_user)


# Sub-paths, actions and the slash-less list path, from real rows.
crud.add_extras(router, Summary, "summary", reader=get_current_user, writer=get_current_user)
crud.mark_own_rows(router)
