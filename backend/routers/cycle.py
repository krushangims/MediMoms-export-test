"""Cycle & pregnancy: the person's own log; cycle lengths, estimates and gestational age worked out here."""
import json
from datetime import date, datetime, timedelta
from typing import List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models.cycle import CyPeriod, CyPregnancy

router = APIRouter(tags=["Cycle & pregnancy"])

CUSTOMER_ROLES = ["patients"]
READ_ONLY_ROLES = []
STAFF_ROLES = ["doctor"]   # by the brief's names; an unknown role is not staff


def _norm(r) -> str:
    return str(r or "").strip().lower().replace("-", "_").replace(" ", "_").rstrip("s")


def _get(u, k):
    return u.get(k) if isinstance(u, dict) else getattr(u, k, None)


def _uid(u) -> str:
    return str(_get(u, "id") or "")


def _is_admin(u) -> bool:
    admins = {"admin", "administrator", "superuser", "super_admin", "superadmin", "owner"}
    try:
        from scaffold_crud import ADMIN_ROLES, _ALWAYS_ADMIN
        admins |= set(ADMIN_ROLES) | set(_ALWAYS_ADMIN)
    except Exception:  # noqa: BLE001 - an app without the module has only these admins
        pass
    return _norm(_get(u, "role")) in {_norm(r) for r in admins}


def is_staff(u) -> bool:
    role = _norm(_get(u, "role"))
    if role in {_norm(r) for r in CUSTOMER_ROLES}:
        return False
    return _is_admin(u) or role in {_norm(r) for r in STAFF_ROLES} or role in {_norm(r) for r in READ_ONLY_ROLES}


def can_change(u) -> bool:
    return is_staff(u) and _norm(_get(u, "role")) not in {_norm(r) for r in READ_ONLY_ROLES}


def staff_only(u=Depends(get_current_user)):
    if not is_staff(u):
        raise HTTPException(status_code=403, detail="Only staff can do that.")
    return u


def staff_writer(u=Depends(get_current_user)):
    if not can_change(u):
        raise HTTPException(status_code=403, detail="Only staff can do that.")
    return u


def _iso(v):
    return (v.isoformat() + "Z") if v else None


def _clean(text: str, field: str) -> str:
    """Input checked on the server: spaces alone are not a value."""
    text = (text or "").strip()
    if not text:
        raise HTTPException(status_code=422, detail=f"{field} cannot be empty.")
    return text



def _user_model():
    try:
        from models.user import User
        return User
    except Exception:  # noqa: BLE001 - an app without a user table has no people to list
        return None


def _name(u) -> str:
    return str(_get(u, "full_name") or " ".join(x for x in (_get(u, "first_name"), _get(u, "last_name")) if x)
               or _get(u, "email") or "")


def _is_customer(u) -> bool:
    return _norm(_get(u, "role")) in {_norm(r) for r in CUSTOMER_ROLES}


def _person(db, pid):
    """A signed-in, active customer of this app, or None."""
    User = _user_model()
    if User is None or not str(pid or "").strip():
        return None
    key = int(pid) if str(pid).isdigit() else pid
    u = db.query(User).filter(User.id == key).first()
    if u is None or _get(u, "is_active") is False or not _is_customer(u):
        return None
    return u


def _people(db, q: str = "", staff: bool = False, limit: int = 50) -> list:
    """Customers (or, with staff=True, staff), by name; never more than `limit`."""
    User = _user_model()
    if User is None:
        return []
    out = []
    for u in db.query(User).all():
        if _get(u, "is_active") is False or (is_staff(u) if staff else _is_customer(u)) is False:
            continue
        n = _name(u)
        if q and q.lower() not in (n + " " + str(_get(u, "email") or "")).lower():
            continue
        out.append({"id": _uid(u), "name": n})
    return sorted(out, key=lambda p: p["name"].lower())[:limit]


KEEP = 6
PREG_DAYS = 280
SYMPTOMS = ("cramps", "headache", "bloating", "breast_tenderness", "mood", "fatigue", "acne", "back_pain", "nausea")


def _today() -> date:
    return datetime.utcnow().date()


def person_only(u=Depends(get_current_user)):
    if not _is_customer(u):
        raise HTTPException(status_code=403, detail="Only the person keeps their own log.")
    return u


def _cycle(starts) -> dict:
    s = sorted(set(starts))
    lengths = [{"from": a.isoformat(), "to": b.isoformat(), "days": (b - a).days} for a, b in zip(s, s[1:])]
    used = [x["days"] for x in lengths[-KEEP:]]
    avg = round(sum(used) / len(used), 1) if used else None
    nxt = s[-1] + timedelta(days=int(avg + 0.5)) if avg is not None else None
    return {"lengths": lengths[-12:], "used": len(used), "average": avg, "last_start": s[-1].isoformat() if s else None,
            "next_estimate": nxt.isoformat() if nxt else None, "next_in_days": (nxt - _today()).days if nxt else None}


def _preg(p) -> Optional[dict]:
    if p is None or (p.confirmed_due is None and p.lmp is None):
        return None
    today = _today()
    edd = p.confirmed_due or (p.lmp + timedelta(days=PREG_DAYS))
    start = edd - timedelta(days=PREG_DAYS)
    ga = max(0, (today - start).days)
    weeks, days = divmod(ga, 7)
    return {"id": p.id, "basis": "confirmed" if p.confirmed_due else "lmp",
            "lmp": p.lmp.isoformat() if p.lmp else None,
            "lmp_edd": (p.lmp + timedelta(days=PREG_DAYS)).isoformat() if p.lmp else None,
            "confirmed_due": p.confirmed_due.isoformat() if p.confirmed_due else None,
            "confirmed_by_name": p.confirmed_by_name or "", "confirmed_at": _iso(p.confirmed_at),
            "confirmed_note": p.confirmed_note or "", "edd": edd.isoformat(), "ga_days": ga, "weeks": weeks, "days": days,
            "trimester": 1 if ga < 98 else 2 if ga < 196 else 3, "days_to_due": (edd - today).days,
            "t2_from": (start + timedelta(days=98)).isoformat(), "t3_from": (start + timedelta(days=196)).isoformat(),
            "start": start.isoformat(), "stale": ga > 308}


def _symptoms(raw) -> list:
    try:
        v = json.loads(raw or "[]")
        return [s for s in v if s in SYMPTOMS] if isinstance(v, list) else []
    except ValueError:
        return []


def _period_out(p: CyPeriod) -> dict:
    return {"id": p.id, "start": p.start_day.isoformat(), "end": p.end_day.isoformat() if p.end_day else None,
            "days": (p.end_day - p.start_day).days + 1 if p.end_day else None, "flow": p.flow or "", "symptoms": _symptoms(p.symptoms),
            "note": p.note or "", "updated_at": _iso(p.updated_at)}


def _active(db, pid: str):
    return (db.query(CyPregnancy).filter(CyPregnancy.person_id == str(pid), CyPregnancy.status == "active")
            .order_by(CyPregnancy.id.desc()).first())


def _timeline(db, pid: str, name: str) -> dict:
    periods = db.query(CyPeriod).filter(CyPeriod.person_id == str(pid)).order_by(CyPeriod.start_day.desc()).limit(120).all()
    cyc = _cycle([p.start_day for p in periods])
    ended = [p for p in periods if p.end_day]
    preg = _preg(_active(db, pid))
    if preg is not None:   # no period estimate while pregnant
        cyc["next_estimate"], cyc["next_in_days"] = None, None
    past = (db.query(CyPregnancy).filter(CyPregnancy.person_id == str(pid), CyPregnancy.status == "ended")
            .order_by(CyPregnancy.ended_on.desc()).limit(10).all())
    return {"person": {"id": str(pid), "name": name}, "periods": [_period_out(p) for p in periods], "cycle": cyc,
            "avg_period_days": round(sum((p.end_day - p.start_day).days + 1 for p in ended[:KEEP]) / len(ended[:KEEP]), 1) if ended else None,
            "pregnancy": preg,
            "past_pregnancies": [{"id": p.id, "edd": (p.confirmed_due or (p.lmp + timedelta(days=PREG_DAYS))).isoformat()
                                  if (p.confirmed_due or p.lmp) else None,
                                  "ended_on": p.ended_on.isoformat() if p.ended_on else None} for p in past]}


@router.get("/status")
def status(u=Depends(get_current_user)):
    return {"is_person": _is_customer(u), "is_staff": is_staff(u), "can_edit": can_change(u)}


# ── the person's own log ──

class PeriodIn(BaseModel):
    start: date
    end: Optional[date] = None
    flow: Literal["", "spotting", "light", "medium", "heavy"] = ""
    symptoms: List[Literal["cramps", "headache", "bloating", "breast_tenderness", "mood", "fatigue", "acne",
                           "back_pain", "nausea"]] = Field(default_factory=list, max_length=9)
    note: str = Field("", max_length=1000)


def _check_period(db, uid: str, body: PeriodIn, skip: Optional[int] = None) -> None:
    today = _today()
    if body.start > today or (body.end and body.end > today):
        raise HTTPException(status_code=422, detail="A day cannot be in the future.")
    if body.end and body.end < body.start:
        raise HTTPException(status_code=422, detail="The end is before the start.")
    if body.end and (body.end - body.start).days > 14:
        raise HTTPException(status_code=422, detail="A period longer than 15 days cannot be logged.")
    a, b = body.start, body.end or body.start
    for p in db.query(CyPeriod).filter(CyPeriod.person_id == uid).all():
        if p.id != skip and p.start_day <= b and (p.end_day or p.start_day) >= a:
            raise HTTPException(status_code=409, detail="This overlaps a period already logged.")


@router.get("/mine")
def mine(db: Session = Depends(get_db), u=Depends(person_only)):
    return {**_timeline(db, _uid(u), _name(u)), "can_log": True}


@router.post("/mine/periods", status_code=201)
def add_period(body: PeriodIn, db: Session = Depends(get_db), u=Depends(person_only)):
    _check_period(db, _uid(u), body)
    db.add(CyPeriod(person_id=_uid(u), start_day=body.start, end_day=body.end, flow=body.flow,
                    symptoms=json.dumps(sorted(set(body.symptoms))), note=body.note.strip()))
    db.commit()
    return _timeline(db, _uid(u), _name(u))


def _own_period(db, pid: int, u) -> CyPeriod:
    p = db.query(CyPeriod).filter(CyPeriod.id == pid, CyPeriod.person_id == _uid(u)).first()
    if p is None:
        raise HTTPException(status_code=404, detail="Not found.")
    return p


@router.put("/mine/periods/{pid}")
def edit_period(pid: int, body: PeriodIn, db: Session = Depends(get_db), u=Depends(person_only)):
    p = _own_period(db, pid, u)
    _check_period(db, _uid(u), body, skip=p.id)
    p.start_day, p.end_day, p.flow, p.note = body.start, body.end, body.flow, body.note.strip()
    p.symptoms, p.updated_at = json.dumps(sorted(set(body.symptoms))), datetime.utcnow()
    db.commit()
    return _timeline(db, _uid(u), _name(u))


@router.delete("/mine/periods/{pid}")
def delete_period(pid: int, db: Session = Depends(get_db), u=Depends(person_only)):
    db.delete(_own_period(db, pid, u))
    db.commit()
    return _timeline(db, _uid(u), _name(u))


class LmpIn(BaseModel):
    lmp: date


@router.put("/mine/pregnancy")
def set_lmp(body: LmpIn, db: Session = Depends(get_db), u=Depends(person_only)):
    """Turn on pregnancy mode, or correct the LMP. A clinician-confirmed due date still wins."""
    today = _today()
    if body.lmp > today:
        raise HTTPException(status_code=422, detail="The day cannot be in the future.")
    if (today - body.lmp).days > 308:
        raise HTTPException(status_code=422, detail="That is more than 44 weeks ago.")
    p = _active(db, _uid(u))
    if p is None:
        p = CyPregnancy(person_id=_uid(u), status="active")
        db.add(p)
    p.lmp, p.updated_at = body.lmp, datetime.utcnow()
    db.commit()
    return _timeline(db, _uid(u), _name(u))


def _end(db, pid: str) -> None:
    p = _active(db, pid)
    if p is None:
        raise HTTPException(status_code=404, detail="Not found.")
    p.status, p.ended_on, p.updated_at = "ended", _today(), datetime.utcnow()
    db.commit()


@router.post("/mine/pregnancy/end")
def end_mine(db: Session = Depends(get_db), u=Depends(person_only)):
    _end(db, _uid(u))
    return _timeline(db, _uid(u), _name(u))


# ── the clinic: read any person's timeline; confirm a due date ──

@router.get("/people")
def people(q: str = Query("", max_length=80), db: Session = Depends(get_db), u=Depends(staff_only)):
    return _people(db, q, limit=200)


def _who(db, pid: str):
    who = _person(db, pid)
    if who is None:
        raise HTTPException(status_code=404, detail="Not found.")
    return who


@router.get("/for/{pid}")
def for_person(pid: str, db: Session = Depends(get_db), u=Depends(staff_only)):
    who = _who(db, pid)
    return {**_timeline(db, _uid(who), _name(who)), "can_log": False, "can_confirm": can_change(u)}


class DueIn(BaseModel):
    due: Optional[date] = None          # empty: clear it, the LMP counts again
    note: str = Field("", max_length=1000)


@router.put("/for/{pid}/due")
def confirm_due(pid: str, body: DueIn, db: Session = Depends(get_db), u=Depends(staff_writer)):
    who = _who(db, pid)
    p = _active(db, _uid(who))
    if body.due is not None:
        today = _today()
        if body.due > today + timedelta(days=PREG_DAYS):
            raise HTTPException(status_code=422, detail="That is more than 280 days ahead.")
        if body.due < today - timedelta(days=42):
            raise HTTPException(status_code=422, detail="That is more than six weeks ago.")
        if p is None:
            p = CyPregnancy(person_id=_uid(who), status="active")
            db.add(p)
        p.confirmed_due, p.confirmed_note = body.due, body.note.strip()
        p.confirmed_by_name, p.confirmed_at = _name(u)[:200], datetime.utcnow()
    else:
        if p is None:
            raise HTTPException(status_code=404, detail="Not found.")
        p.confirmed_due, p.confirmed_note, p.confirmed_by_name, p.confirmed_at = None, "", "", None
        if p.lmp is None:
            p.status, p.ended_on = "ended", _today()
    p.updated_at = datetime.utcnow()
    db.commit()
    return {**_timeline(db, _uid(who), _name(who)), "can_log": False, "can_confirm": True}


@router.post("/for/{pid}/pregnancy/end")
def end_for(pid: str, db: Session = Depends(get_db), u=Depends(staff_writer)):
    who = _who(db, pid)
    _end(db, _uid(who))
    return {**_timeline(db, _uid(who), _name(who)), "can_log": False, "can_confirm": True}
