"""Doses: each person marks only their own; the staff see what was missed."""
import json
import os
import re
from datetime import date, datetime, timedelta, timezone
from typing import List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models.medtrack import DoseEvent, MedSchedule

try:   # erx_layer's prescriptions, when the app writes them
    from models.rx import Prescription
except Exception:
    Prescription = None

router = APIRouter(tags=["Medication"])

CUSTOMER_ROLES = ["patients"]
READ_ONLY_ROLES = []
SELF_ENTRY = False       # no staff in this app: each person keeps their own schedule
MISSED_AFTER_HOURS = 4            # nobody marked it this long after it was due
MARK_WINDOW_DAYS = 7              # how far back a dose can still be marked
MAX_DAYS = 90


def _norm(r) -> str:
    return str(r or "").strip().lower().replace("-", "_").replace(" ", "_").rstrip("s")


def _get(u, k):
    return u.get(k) if isinstance(u, dict) else getattr(u, k, None)


def _uid(u) -> str:
    return str(_get(u, "id") or "")


def _name(u) -> str:
    return str(_get(u, "full_name") or " ".join(x for x in (_get(u, "first_name"), _get(u, "last_name")) if x)
               or _get(u, "name") or _get(u, "email") or "")


def is_customer(u) -> bool:
    return bool(CUSTOMER_ROLES) and _norm(_get(u, "role")) in {_norm(r) for r in CUSTOMER_ROLES}


def is_read_only(u) -> bool:
    return bool(READ_ONLY_ROLES) and _norm(_get(u, "role")) in {_norm(r) for r in READ_ONLY_ROLES}


def staff(u=Depends(get_current_user)):
    if is_customer(u):
        raise HTTPException(status_code=403, detail="Only the staff can see this.")
    return u


def manager(u=Depends(get_current_user)):
    """Who may add or stop a schedule: staff who can write; a person, only in an app with no staff."""
    if is_read_only(u) or (is_customer(u) and not SELF_ENTRY):
        raise HTTPException(status_code=403, detail="Only the care team can change a schedule.")
    return u


def _now() -> datetime:
    """The app's wall clock (APP_TIMEZONE; UTC when unset or unknown)."""
    try:
        from zoneinfo import ZoneInfo
        zone = ZoneInfo(os.getenv("APP_TIMEZONE") or "UTC")
    except Exception:
        zone = timezone.utc
    return datetime.now(zone).replace(tzinfo=None)


def _times(s: MedSchedule) -> List[str]:
    return json.loads(s.times or "[]")


def _part(time_text: str) -> str:
    h = int(time_text[:2])
    return "morning" if h < 11 else "noon" if h < 15 else "evening" if h < 19 else "night"


def _stop_cancelled(db) -> None:
    """A prescription that was cancelled stops being taken."""
    if Prescription is None:
        return
    gone = [r[0] for r in db.query(Prescription.id).filter(Prescription.status == "cancelled").all()]
    if not gone:
        return
    rows = db.query(MedSchedule).filter(MedSchedule.active.is_(True), MedSchedule.prescription_id.in_(gone)).all()
    for s in rows:
        _stop(s)
    if rows:
        db.commit()


def _stop(s: MedSchedule) -> None:
    s.active = False
    s.stopped_local = _now().strftime("%Y-%m-%d %H:%M")
    today = _now().date().isoformat()
    if not s.end_date or s.end_date > today:
        s.end_date = today


def _in_schedule(s: MedSchedule, when_text: str) -> bool:
    day, _, at = when_text.partition(" ")
    return (at in _times(s) and s.start_date <= day and (not s.end_date or day <= s.end_date)
            and when_text >= s.created_local and (not s.stopped_local or when_text <= s.stopped_local))


def _doses(db, rows: List[MedSchedule], first: date, last: date) -> List[dict]:
    """Every dose of these schedules between two days, with what became of it."""
    now = _now()
    ids = [s.id for s in rows]
    marks = {(e.schedule_id, e.scheduled_for): e for e in db.query(DoseEvent).filter(
        DoseEvent.schedule_id.in_(ids or [0]), DoseEvent.scheduled_for >= first.isoformat(),
        DoseEvent.scheduled_for <= last.isoformat() + " 99:99").all()}
    out = []
    for s in rows:
        d = first
        while d <= last:
            for at in _times(s):
                key = d.isoformat() + " " + at
                if not _in_schedule(s, key):
                    continue
                e = marks.get((s.id, key))
                due = datetime.fromisoformat(d.isoformat() + "T" + at)
                state = e.state if e else ("missed" if now > due + timedelta(hours=MISSED_AFTER_HOURS) else "due")
                out.append({"schedule_id": s.id, "person_ref": s.person_ref, "person_name": s.person_name,
                            "drug": s.drug, "dose": s.dose, "scheduled_for": key, "date": d.isoformat(), "time": at,
                            "part": _part(at), "state": state, "unmarked": e is None,
                            "reason": (e.reason if e else "") or ""})
            d += timedelta(days=1)
    return sorted(out, key=lambda x: (x["scheduled_for"], x["drug"]))


def _s_out(s: MedSchedule, for_person: bool = False) -> dict:
    out = {"id": s.id, "drug": s.drug, "dose": s.dose, "times": _times(s), "start_date": s.start_date,
           "end_date": s.end_date, "active": bool(s.active), "prescription_id": s.prescription_id}
    if not for_person:
        out.update(person_ref=s.person_ref, person_name=s.person_name)
    return out


def _mine(db, sid: int, u) -> MedSchedule:
    """A schedule this person may touch; anyone else's does not exist for them."""
    q = db.query(MedSchedule).filter(MedSchedule.id == sid)
    if is_customer(u):
        q = q.filter(MedSchedule.person_ref == _uid(u))
    s = q.first()
    if s is None:
        raise HTTPException(status_code=404, detail="No such schedule")
    return s


def _accounts(db) -> List[dict]:
    try:
        from models.user import User
    except Exception:
        return []
    return [{"id": str(x.id), "name": _name(x) or str(x.id)} for x in db.query(User).limit(2000).all() if is_customer(x)]


# ── the person's own day ──

@router.get("/today")
def today(db: Session = Depends(get_db), u=Depends(get_current_user)):
    """Today's doses and the last seven days, for the person signed in."""
    _stop_cancelled(db)
    rows = db.query(MedSchedule).filter(MedSchedule.person_ref == _uid(u)).limit(200).all()
    day = _now().date()
    doses = _doses(db, rows, day - timedelta(days=6), day)
    week = []
    for n in range(6, -1, -1):
        d = (day - timedelta(days=n)).isoformat()
        those = [x for x in doses if x["date"] == d]
        week.append({"date": d, "total": len(those), "taken": sum(x["state"] == "taken" for x in those),
                     "missed": sum(x["state"] == "missed" for x in those)})
    return {"date": day.isoformat(), "doses": [x for x in doses if x["date"] == day.isoformat()], "week": week,
            "can_mark": is_customer(u), "can_manage": is_customer(u) and SELF_ENTRY}


class MarkIn(BaseModel):
    schedule_id: int = Field(ge=1)
    scheduled_for: str = Field(pattern=r"^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$")
    state: Literal["taken", "missed"]
    reason: str = Field("", max_length=300)


@router.post("/doses/mark")
def mark(body: MarkIn, db: Session = Depends(get_db), u=Depends(get_current_user)):
    """Only the person whose dose it is. A wrong mark can be changed for a week."""
    if not is_customer(u):
        raise HTTPException(status_code=403, detail="Only the patient marks a dose.")
    s = _mine(db, body.schedule_id, u)
    if not _in_schedule(s, body.scheduled_for):
        raise HTTPException(status_code=422, detail="This schedule has no dose at that time.")
    day = body.scheduled_for[:10]
    today_ = _now().date()
    if day > today_.isoformat():
        raise HTTPException(status_code=409, detail="This dose is not due yet.")
    if day < (today_ - timedelta(days=MARK_WINDOW_DAYS)).isoformat():
        raise HTTPException(status_code=409, detail="This dose is too old to change.")
    reason = body.reason.strip() if body.state == "missed" else ""
    q = db.query(DoseEvent).filter(DoseEvent.schedule_id == s.id, DoseEvent.scheduled_for == body.scheduled_for)
    e = q.first()
    if e is None:
        db.add(DoseEvent(schedule_id=s.id, person_ref=s.person_ref, scheduled_for=body.scheduled_for,
                         state=body.state, reason=reason))
        try:
            db.commit()
            return {"ok": True, "state": body.state}
        except IntegrityError:     # the same dose marked twice at once
            db.rollback()
            e = q.first()
    e.state, e.reason, e.marked_at = body.state, reason, datetime.utcnow()
    db.commit()
    return {"ok": True, "state": body.state}


# ── schedules ──

_TIME = r"^([01]\d|2[0-3]):[0-5]\d$"


class ScheduleIn(BaseModel):
    person_ref: str = Field("", max_length=64)
    drug: str = Field(min_length=2, max_length=200)
    dose: str = Field("", max_length=120)
    times: List[str] = Field(min_length=1, max_length=8)
    start_date: str = Field("", max_length=10)
    end_date: str = Field("", max_length=10)


def _clean_times(times: List[str]) -> List[str]:
    if any(not re.match(_TIME, str(t)) for t in times):
        raise HTTPException(status_code=422, detail="Times are 24-hour, like 08:00.")
    return sorted(set(times))


def _clean_dates(start: str, end: str) -> tuple:
    try:
        start = date.fromisoformat(start).isoformat() if start else _now().date().isoformat()
        end = date.fromisoformat(end).isoformat() if end else ""
    except ValueError:
        raise HTTPException(status_code=422, detail="Dates are like 2026-11-30.")
    if end and end < start:
        raise HTTPException(status_code=422, detail="The end date is before the start date.")
    return start, end


def _new(person: dict, drug: str, dose: str, times: List[str], start: str, end: str, u, rx: Optional[int] = None) -> MedSchedule:
    return MedSchedule(person_ref=person["id"], person_name=person["name"][:200], drug=drug.strip(), dose=dose.strip(),
                       times=json.dumps(times), start_date=start, end_date=end, prescription_id=rx,
                       created_local=_now().strftime("%Y-%m-%d %H:%M"), created_by=_uid(u))


def _person(db, ref: str, u) -> dict:
    if is_customer(u):
        return {"id": _uid(u), "name": _name(u)}
    found = next((p for p in _accounts(db) if p["id"] == str(ref)), None)
    if found is None:
        raise HTTPException(status_code=422, detail="Choose who this schedule is for.")
    return found


@router.get("/status")
def status(u=Depends(get_current_user)):
    return {"can_manage": not is_read_only(u) and (not is_customer(u) or SELF_ENTRY),
            "from_prescriptions": Prescription is not None}


@router.get("/people")
def people(db: Session = Depends(get_db), u=Depends(staff)):
    return _accounts(db)


@router.get("/schedules")
def schedules(person: str = Query("", max_length=64), limit: int = Query(100, ge=1, le=200), offset: int = Query(0, ge=0),
              db: Session = Depends(get_db), u=Depends(get_current_user)):
    _stop_cancelled(db)
    q = db.query(MedSchedule)
    if is_customer(u):
        q = q.filter(MedSchedule.person_ref == _uid(u))
    elif person:
        q = q.filter(MedSchedule.person_ref == person)
    return {"total": q.count(), "items": [_s_out(s, is_customer(u)) for s in
                                          q.order_by(MedSchedule.active.desc(), MedSchedule.id.desc()).offset(offset).limit(limit).all()]}


@router.get("/schedules/{sid}")
def schedule(sid: int, db: Session = Depends(get_db), u=Depends(get_current_user)):
    return _s_out(_mine(db, sid, u), is_customer(u))


@router.post("/schedules", status_code=201)
def add_schedule(body: ScheduleIn, db: Session = Depends(get_db), u=Depends(manager)):
    start, end = _clean_dates(body.start_date, body.end_date)
    s = _new(_person(db, body.person_ref, u), body.drug, body.dose, _clean_times(body.times), start, end, u)
    db.add(s)
    db.commit()
    db.refresh(s)
    return _s_out(s, is_customer(u))


@router.put("/schedules/{sid}")
def edit_schedule(sid: int, body: ScheduleIn, db: Session = Depends(get_db), u=Depends(manager)):
    """New times begin today: the doses already past keep the times they had."""
    s = _mine(db, sid, u)
    if not s.active:
        raise HTTPException(status_code=409, detail="This schedule has stopped.")
    times = _clean_times(body.times)
    start, end = _clean_dates(body.start_date or s.start_date, body.end_date)
    today_ = _now().date()
    if times != _times(s) and s.start_date < today_.isoformat():
        s.active, s.end_date = False, (today_ - timedelta(days=1)).isoformat()
        n = _new({"id": s.person_ref, "name": s.person_name}, body.drug, body.dose, times, today_.isoformat(), end, u, s.prescription_id)
        n.created_local = today_.isoformat() + " 00:00"
        db.add(n)
        db.flush()
        db.query(DoseEvent).filter(DoseEvent.schedule_id == s.id, DoseEvent.scheduled_for >= today_.isoformat()) \
            .update({DoseEvent.schedule_id: n.id}, synchronize_session=False)
        s = n
    else:
        s.drug, s.dose, s.times, s.start_date, s.end_date = body.drug.strip(), body.dose.strip(), json.dumps(times), start, end
    db.commit()
    return _s_out(s, is_customer(u))


@router.delete("/schedules/{sid}")
def stop_schedule(sid: int, db: Session = Depends(get_db), u=Depends(manager)):
    """Stopped, never deleted: the doses already marked stay on the record."""
    _stop(_mine(db, sid, u))
    db.commit()
    return {"ok": True}


# ── from a prescription ──

def suggest_times(directions: str) -> List[str]:
    """The times a prescription's words mean. Nothing guessed: no match, no times, and the staff type them."""
    t = (directions or "").lower()
    if re.search(r"as needed|\bprn\b|when required", t):
        return []
    if re.search(r"four times|4 times|\bqid\b|every 6 hours|q6h", t):
        return ["06:00", "12:00", "18:00", "22:00"]
    if re.search(r"three times|3 times|\btid\b|every 8 hours|q8h", t):
        return ["08:00", "14:00", "20:00"]
    if re.search(r"twice|two times|2 times|\bbid\b|every 12 hours|q12h", t):
        return ["08:00", "20:00"]
    if re.search(r"bedtime|at night|nightly|\bhs\b", t):
        return ["21:00"]
    if re.search(r"once|daily|every day|\bqd\b|morning", t):
        return ["08:00"]
    return []


def _rx_label(rx) -> str:
    return " ".join(x for x in (rx.strength, rx.form) if x)


@router.get("/prescriptions")
def prescriptions(db: Session = Depends(get_db), u=Depends(staff)):
    """Signed prescriptions, of people with an account, that have no schedule yet."""
    if Prescription is None:
        return []
    done = {r[0] for r in db.query(MedSchedule.prescription_id).filter(MedSchedule.active.is_(True),
                                                                     MedSchedule.prescription_id.isnot(None)).all()}
    rows = db.query(Prescription).filter(Prescription.status == "signed", Prescription.patient_kind == "account") \
        .order_by(Prescription.id.desc()).limit(200).all()
    return [{"id": r.id, "number": r.number, "person_ref": r.patient_ref, "person_name": r.patient_name, "drug": r.drug,
             "dose": _rx_label(r), "directions": r.directions, "suggested_times": suggest_times(r.directions)}
            for r in rows if r.id not in done]


class FromRxIn(BaseModel):
    times: List[str] = Field(default_factory=list, max_length=8)
    start_date: str = Field("", max_length=10)
    end_date: str = Field("", max_length=10)


@router.post("/schedules/from-prescription/{rid}", status_code=201)
def from_prescription(rid: int, body: FromRxIn, db: Session = Depends(get_db), u=Depends(manager)):
    if Prescription is None or is_customer(u):
        raise HTTPException(status_code=404, detail="No such prescription")
    rx = db.query(Prescription).filter(Prescription.id == rid).first()
    if rx is None or rx.status != "signed" or rx.patient_kind != "account":
        raise HTTPException(status_code=404, detail="No such prescription")
    if db.query(MedSchedule).filter(MedSchedule.prescription_id == rid, MedSchedule.active.is_(True)).first():
        raise HTTPException(status_code=409, detail="This prescription already has a schedule.")
    times = _clean_times(body.times or suggest_times(rx.directions))
    if not times:
        raise HTTPException(status_code=422, detail="Add the times: the directions do not name them.")
    start, end = _clean_dates(body.start_date, body.end_date)
    s = _new({"id": rx.patient_ref, "name": rx.patient_name}, rx.drug, _rx_label(rx), times, start, end, u, rx.id)
    db.add(s)
    db.commit()
    db.refresh(s)
    return _s_out(s)


# ── what the staff see ──

def _window(days: int):
    last = _now().date()
    return last - timedelta(days=days - 1), last


@router.get("/missed")
def missed(days: int = Query(14, ge=1, le=MAX_DAYS), limit: int = Query(100, ge=1, le=200), offset: int = Query(0, ge=0),
           db: Session = Depends(get_db), u=Depends(staff)):
    _stop_cancelled(db)
    first, last = _window(days)
    rows = db.query(MedSchedule).filter(MedSchedule.start_date <= last.isoformat()).limit(2000).all()
    found = [x for x in _doses(db, rows, first, last) if x["state"] == "missed"]
    found.reverse()
    return {"total": len(found), "days": days, "items": found[offset:offset + limit]}


@router.get("/adherence")
def adherence(days: int = Query(14, ge=1, le=MAX_DAYS), limit: int = Query(100, ge=1, le=200), offset: int = Query(0, ge=0),
              db: Session = Depends(get_db), u=Depends(staff)):
    """Per person: of the doses that have come and gone, how many were taken."""
    _stop_cancelled(db)
    first, last = _window(days)
    rows = db.query(MedSchedule).filter(MedSchedule.start_date <= last.isoformat()).limit(2000).all()
    people_: dict = {}
    for x in _doses(db, rows, first, last):
        p = people_.setdefault(x["person_ref"], {"person_ref": x["person_ref"], "person_name": x["person_name"], "taken": 0, "missed": 0})
        if x["state"] in ("taken", "missed"):
            p[x["state"]] += 1
    for p in people_.values():
        seen = p["taken"] + p["missed"]
        p["percent"] = round(100 * p["taken"] / seen) if seen else None
    order = sorted(people_.values(), key=lambda p: (p["percent"] is None, p["percent"] or 0, p["person_name"]))
    return {"total": len(order), "days": days, "items": order[offset:offset + limit]}
