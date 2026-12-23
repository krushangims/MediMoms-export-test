"""Progress: named measures, one person's values, the change since the first."""
import json
import re
from datetime import datetime, timedelta, timezone
from typing import List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models.progress import ProgressEntry, ProgressMeasure

router = APIRouter(tags=["Progress"])

CUSTOMER_ROLES = ["patients"]
READ_ONLY_ROLES = []
CARE_ROLES = ["admin", "clinician", "doctor", "nurse"]      # the brief's roles that reach health records
NAMED = json.loads("[]")    # the measures the idea names
MAX_POINTS = 1000


def _norm(r) -> str:
    return str(r or "").strip().lower().replace("-", "_").replace(" ", "_").rstrip("s")


def _get(u, k):
    return u.get(k) if isinstance(u, dict) else getattr(u, k, None)


def _uid(u) -> str:
    return str(_get(u, "id") or "")


def _name(u) -> str:
    return str(_get(u, "full_name") or " ".join(x for x in (_get(u, "first_name"), _get(u, "last_name")) if x)
               or _get(u, "email") or "")


def is_customer(u) -> bool:
    return bool(CUSTOMER_ROLES) and _norm(_get(u, "role")) in {_norm(r) for r in CUSTOMER_ROLES}


def care(u=Depends(get_current_user)):
    if is_customer(u) or _norm(_get(u, "role")) not in {_norm(r) for r in CARE_ROLES}:
        raise HTTPException(status_code=403, detail="Only the care team can do that.")
    return u


def writer(u=Depends(care)):
    if READ_ONLY_ROLES and _norm(_get(u, "role")) in {_norm(r) for r in READ_ONLY_ROLES}:
        raise HTTPException(status_code=403, detail="Read-only access")
    return u


def _iso(v):
    return (v.isoformat() + "Z") if v else None      # stored UTC, said so


def _people(db):
    try:
        from models.user import User
    except Exception:
        return {}
    return {str(x.id): x for x in db.query(User).all() if is_customer(x)}


def _seed(db) -> None:
    """The idea's measures, once. Two first requests at once: the unique key decides."""
    have = {k for (k,) in db.query(ProgressMeasure.key).all()}
    new = [m for m in NAMED if m["key"] not in have]
    if not new:
        return
    for m in new:
        db.add(ProgressMeasure(key=m["key"], label=m["label"], i18n=m.get("i18n") or "", unit=m["unit"], kind=m["kind"],
                               low=m["low"], high=m["high"], created_by="idea"))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()


def _active(db) -> List[ProgressMeasure]:
    _seed(db)
    return db.query(ProgressMeasure).filter(ProgressMeasure.active.is_(True)).order_by(ProgressMeasure.id).all()


def _m_out(m: ProgressMeasure) -> dict:
    return {"key": m.key, "label": m.label, "i18n": m.i18n, "unit": m.unit, "kind": m.kind, "low": m.low, "high": m.high, "goal": m.goal}


def _series(db, person: str, m: ProgressMeasure) -> dict:
    q = db.query(ProgressEntry).filter(ProgressEntry.person_id == person, ProgressEntry.measure_key == m.key)
    first = q.order_by(ProgressEntry.at.asc(), ProgressEntry.id.asc()).first()
    recent = q.order_by(ProgressEntry.at.desc(), ProgressEntry.id.desc()).limit(MAX_POINTS).all()
    latest = recent[0] if recent else None
    return {**_m_out(m), "points": [{"at": _iso(e.at), "value": e.value} for e in reversed(recent)],
            "first": {"at": _iso(first.at), "value": first.value} if first else None,
            "latest": {"at": _iso(latest.at), "value": latest.value} if latest else None,
            "change": round(latest.value - first.value, 2) if first and latest and first.id != latest.id else None}


def _report(db, person: str) -> dict:
    return {"person_id": person, "measures": [_series(db, person, m) for m in _active(db)]}


@router.get("/measures")
def list_measures(db: Session = Depends(get_db), u=Depends(get_current_user)):
    return [_m_out(m) for m in _active(db)]


class MeasureIn(BaseModel):
    label: str = Field(min_length=1, max_length=120)
    unit: str = Field("", max_length=16)
    kind: Literal["scale", "number", "yes_no"] = "number"
    low: float = 0
    high: float = 10
    goal: Optional[float] = None


def _check_measure(body: MeasureIn) -> tuple:
    low, high = (0.0, 1.0) if body.kind == "yes_no" else (body.low, body.high)
    if low >= high:
        raise HTTPException(status_code=422, detail="The lowest value must be below the highest")
    if body.goal is not None and not (low <= body.goal <= high):
        raise HTTPException(status_code=422, detail="The goal must be inside the range")
    return low, high


@router.post("/measures", status_code=201)
def add_measure(body: MeasureIn, db: Session = Depends(get_db), u=Depends(writer)):
    low, high = _check_measure(body)
    key = re.sub(r"[^a-z0-9]+", "_", body.label.lower()).strip("_")[:40] or "measure"
    if db.query(ProgressMeasure).filter(ProgressMeasure.key == key).first():
        raise HTTPException(status_code=409, detail="A measure with this name already exists")
    m = ProgressMeasure(key=key, label=body.label.strip(), unit=body.unit.strip(), kind=body.kind, low=low, high=high,
                        goal=body.goal, created_by=_uid(u))
    db.add(m)
    db.commit()
    return _m_out(m)


@router.put("/measures/{key}")
def edit_measure(key: str, body: MeasureIn, db: Session = Depends(get_db), u=Depends(writer)):
    m = db.query(ProgressMeasure).filter(ProgressMeasure.key == key).first()
    if m is None:
        raise HTTPException(status_code=404, detail="No such measure")
    low, high = _check_measure(body)
    outside = db.query(ProgressEntry).filter(ProgressEntry.measure_key == key,
                                             (ProgressEntry.value < low) | (ProgressEntry.value > high)).first()
    if outside:
        raise HTTPException(status_code=409, detail="Values already saved fall outside this range")
    if body.label.strip() != m.label:
        m.i18n = ""       # renamed: it is no longer the platform's word
    m.label, m.unit, m.kind, m.low, m.high, m.goal = body.label.strip(), body.unit.strip(), body.kind, low, high, body.goal
    db.commit()
    return _m_out(m)


class EntryIn(BaseModel):
    measure_key: str = Field(min_length=1, max_length=48)
    value: float


class EntriesIn(BaseModel):
    entries: List[EntryIn] = Field(min_length=1, max_length=50)
    at: Optional[str] = Field(None, max_length=40)      # ISO 8601 with its zone; now when left out
    person_id: Optional[str] = Field(None, max_length=64)   # the care team, entering for someone


def _when(text: Optional[str]) -> datetime:
    if not text:
        return datetime.utcnow()
    try:
        at = datetime.fromisoformat(str(text).strip().replace("Z", "+00:00"))
    except ValueError:
        raise HTTPException(status_code=422, detail="The time could not be read")
    if at.tzinfo is None:
        raise HTTPException(status_code=422, detail="The time needs its time zone")
    at = at.astimezone(timezone.utc).replace(tzinfo=None)
    if at > datetime.utcnow() + timedelta(minutes=5):
        raise HTTPException(status_code=422, detail="A value cannot be in the future")
    return at


@router.post("/entries", status_code=201)
def add_entries(body: EntriesIn, db: Session = Depends(get_db), u=Depends(get_current_user)):
    """One save: every value is checked before any is kept."""
    if is_customer(u):
        if body.person_id and body.person_id != _uid(u):
            raise HTTPException(status_code=403, detail="You can only add your own values")
        person = _uid(u)
    else:
        writer(care(u))
        if not body.person_id or body.person_id not in _people(db):
            raise HTTPException(status_code=422, detail="Choose whose values these are")
        person = body.person_id
    known = {m.key: m for m in _active(db)}
    at = _when(body.at)
    for e in body.entries:
        m = known.get(e.measure_key)
        if m is None:
            raise HTTPException(status_code=422, detail="That measure is not recorded here")
        if not (m.low <= e.value <= m.high):
            raise HTTPException(status_code=422, detail="That value is outside this measure's range")
    for e in body.entries:
        db.add(ProgressEntry(person_id=person, measure_key=e.measure_key, value=e.value, at=at, entered_by=_uid(u)))
    db.commit()
    return {"saved": len(body.entries)}


@router.get("/mine")
def mine(db: Session = Depends(get_db), u=Depends(get_current_user)):
    return _report(db, _uid(u))


@router.get("/people")
def people(limit: int = Query(50, ge=1, le=200), offset: int = Query(0, ge=0),
           db: Session = Depends(get_db), u=Depends(care)):
    """The care team's list: biggest change first, in each person's largest relative move."""
    rows = []
    measures = _active(db)
    for pid, p in _people(db).items():
        best, last = None, None
        for m in measures:
            s = _series(db, pid, m)
            if s["latest"] and (last is None or s["latest"]["at"] > last):
                last = s["latest"]["at"]
            if s["change"] is not None:
                share = abs(s["change"]) / ((m.high - m.low) or 1)
                if best is None or share > best["share"]:
                    best = {"share": share, "key": m.key, "label": m.label, "i18n": m.i18n, "unit": m.unit, "change": s["change"]}
        rows.append({"id": pid, "name": _name(p) or pid, "biggest": best, "last": last})
    rows.sort(key=lambda r: (-(r["biggest"] or {}).get("share", -1), r["name"]))
    return {"total": len(rows), "items": rows[offset:offset + limit]}


@router.get("/{person_id}")
def person_report(person_id: str, db: Session = Depends(get_db), u=Depends(get_current_user)):
    """One person's series. Their own, or the care team's for their customers. Nobody else's."""
    if person_id != _uid(u):
        care(u)
        if person_id not in _people(db):
            raise HTTPException(status_code=404, detail="No such person")
    return _report(db, person_id)
