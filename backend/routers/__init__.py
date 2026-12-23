from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db

router = APIRouter(prefix="/api/__init__", tags=["  Init  "])


@router.get("")
async def list___init__(skip: int = 0, limit: int = 20, db: Session = Depends(get_db)):
    return []


@router.get("/{id}")
async def get___init__(id: str, db: Session = Depends(get_db)):
    return {"id": id, "status": "ok"}
