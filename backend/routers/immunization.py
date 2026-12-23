"""Immunizations: the clinic's schedule, worked out per person into given, upcoming, due and overdue."""
import calendar
from datetime import date, datetime, timedelta
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models.immunization import ImBirth, ImDose, ImSchedule

try:   # family layer (N11): family members have schedules too
    from models.family import FmMember
except Exception:  # noqa: BLE001
    FmMember = None

router = APIRouter(tags=["Immunizations"])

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



def _today() -> date:
    return datetime.utcnow().date()


def _add(d: date, value: int, unit: str) -> date:
    if unit == "days":
        return d + timedelta(days=value)
    if unit == "weeks":
        return d + timedelta(weeks=value)
    months = value * (12 if unit == "years" else 1)
    y, m = divmod(d.month - 1 + months, 12)
    y, m = d.year + y, m + 1
    return date(y, m, min(d.day, calendar.monthrange(y, m)[1]))


def _subject(db, key: str, u, write: bool = False) -> dict:
    """Who a key names, if the caller may see it: staff anyone; a person themselves and their own family."""
    kind, _, ident = str(key or "").partition(":")
    me = _uid(u)
    if kind == "u":
        who = _person(db, ident)
        if who is None or not (is_staff(u) or (_is_customer(u) and ident == me)):
            raise HTTPException(status_code=404, detail="Not found.")
        b = db.query(ImBirth).filter(ImBirth.subject_key == key).first()
        dob = b.dob if b else None
        if dob is None:
            v = _get(who, "date_of_birth") or _get(who, "dob")
            if isinstance(v, datetime):   # a DateTime column: its day (a datetime cannot be compared with a date)
                v = v.date()
            dob = v if isinstance(v, date) else None
        return {"key": key, "name": _name(who), "dob": dob, "holder_id": ident, "family": False}
    if kind == "f" and FmMember is not None and ident.isdigit():
        m = db.query(FmMember).filter(FmMember.id == int(ident), FmMember.active.is_(True)).first()
        if m is not None and (is_staff(u) or (_is_customer(u) and m.holder_id == me)):
            return {"key": key, "name": m.name, "dob": m.dob, "holder_id": m.holder_id, "family": True,
                    "relation": m.relation}
    raise HTTPException(status_code=404, detail="Not found.")


def _sched_out(s: ImSchedule) -> dict:
    return {"id": s.id, "vaccine": s.vaccine, "dose_label": s.dose_label or "", "age_value": s.age_value,
            "age_unit": s.age_unit, "window_days": s.window_days, "notes": s.notes or "", "active": s.active}


def _dose_out(d: ImDose) -> dict:
    return {"id": d.id, "schedule_id": d.schedule_id, "vaccine": d.vaccine, "dose_label": d.dose_label or "",
            "given_on": d.given_on.isoformat(), "batch_no": d.batch_no or "", "site": d.site or "", "note": d.note or "",
            "reported": d.reported, "recorded_by_name": d.recorded_by_name, "voided": d.voided,
            "void_reason": d.void_reason or ""}


def _card(db, subj: dict) -> dict:
    today, dob = _today(), subj["dob"]
    sched = db.query(ImSchedule).filter(ImSchedule.active.is_(True)).order_by(ImSchedule.position, ImSchedule.id).all()
    doses = (db.query(ImDose).filter(ImDose.subject_key == subj["key"], ImDose.voided.is_(False))
             .order_by(ImDose.given_on).all())
    # a clinic-recorded dose counts before one the family reported
    by_sched = {}
    for d in sorted(doses, key=lambda x: x.reported):
        if d.schedule_id is not None:
            by_sched.setdefault(d.schedule_id, d)
    rows, counts = [], {"given": 0, "upcoming": 0, "due": 0, "overdue": 0, "no_dob": 0}
    for s in sched:
        given = by_sched.get(s.id)
        due_on = _add(dob, s.age_value, s.age_unit) if dob else None
        if given is not None:
            state = "given"
        elif due_on is None:
            state = "no_dob"
        elif today < due_on:
            state = "upcoming"
        elif today <= due_on + timedelta(days=s.window_days):
            state = "due"
        else:
            state = "overdue"
        counts[state] += 1
        rows.append({**_sched_out(s), "schedule_id": s.id, "due_on": due_on.isoformat() if due_on else None,
                     "late_after": (due_on + timedelta(days=s.window_days)).isoformat() if due_on else None,
                     "state": state, "given": _dose_out(given) if given else None})
    used = {d.id for d in by_sched.values()}
    return {"key": subj["key"], "name": subj["name"], "dob": dob.isoformat() if dob else None,
            "family": subj.get("family", False), "relation": subj.get("relation", ""), "rows": rows, "counts": counts,
            "other_doses": [_dose_out(d) for d in doses if d.id not in used]}


@router.get("/schedule")
def schedule(all: bool = False, db: Session = Depends(get_db), u=Depends(get_current_user)):
    q = db.query(ImSchedule)
    if not (all and is_staff(u)):
        q = q.filter(ImSchedule.active.is_(True))
    return [_sched_out(s) for s in q.order_by(ImSchedule.position, ImSchedule.id).all()]


class ScheduleIn(BaseModel):
    vaccine: str = Field(min_length=1, max_length=120)
    dose_label: str = Field("", max_length=60)
    age_value: int = Field(ge=0, le=1200)
    age_unit: Literal["days", "weeks", "months", "years"]
    window_days: int = Field(30, ge=0, le=3650)
    notes: str = Field("", max_length=1000)
    active: bool = True


@router.post("/schedule", status_code=201)
def add_schedule(body: ScheduleIn, db: Session = Depends(get_db), u=Depends(staff_writer)):
    last = db.query(ImSchedule).count()
    s = ImSchedule(vaccine=_clean(body.vaccine, "Vaccine"), dose_label=body.dose_label.strip(), age_value=body.age_value,
                   age_unit=body.age_unit, window_days=body.window_days, notes=body.notes.strip(), active=body.active,
                   position=last)
    db.add(s)
    db.commit()
    return _sched_out(s)


@router.put("/schedule/{sid}")
def edit_schedule(sid: int, body: ScheduleIn, db: Session = Depends(get_db), u=Depends(staff_writer)):
    s = db.query(ImSchedule).filter(ImSchedule.id == sid).first()
    if s is None:
        raise HTTPException(status_code=404, detail="Not found.")
    s.vaccine, s.dose_label = _clean(body.vaccine, "Vaccine"), body.dose_label.strip()
    s.age_value, s.age_unit, s.window_days = body.age_value, body.age_unit, body.window_days
    s.notes, s.active = body.notes.strip(), body.active
    db.commit()
    return _sched_out(s)


@router.get("/people")
def people(q: str = Query("", max_length=80), db: Session = Depends(get_db), u=Depends(staff_only)):
    """The app's people, and their family members when the app has the family layer."""
    out = [{"id": "u:" + p["id"], "name": p["name"]} for p in _people(db, q, limit=200)]
    if FmMember is not None:
        holders = {p["id"]: p["name"] for p in _people(db, "", limit=100000)}
        for m in db.query(FmMember).filter(FmMember.active.is_(True)).all():
            label = m.name + (" · " + holders[m.holder_id] if m.holder_id in holders else "")
            if not q or q.lower() in label.lower():
                out.append({"id": "f:%d" % m.id, "name": label})
    return sorted(out, key=lambda p: p["name"].lower())[:200]


@router.get("/mine")
def mine(db: Session = Depends(get_db), u=Depends(get_current_user)):
    if not _is_customer(u):
        raise HTTPException(status_code=403, detail="These are a person's own vaccinations.")
    subjects = [{"id": "u:" + _uid(u), "name": _name(u), "self": True}]
    if FmMember is not None:
        for m in (db.query(FmMember).filter(FmMember.holder_id == _uid(u), FmMember.active.is_(True))
                  .order_by(FmMember.created_at).all()):
            subjects.append({"id": "f:%d" % m.id, "name": m.name, "self": False})
    return {"subjects": subjects}


@router.get("/for/{key}")
def card(key: str, db: Session = Depends(get_db), u=Depends(get_current_user)):
    return {**_card(db, _subject(db, key, u)), "can_record": can_change(u), "can_report": _is_customer(u)}


class DobIn(BaseModel):
    dob: date


@router.put("/for/{key}/dob")
def set_dob(key: str, body: DobIn, db: Session = Depends(get_db), u=Depends(get_current_user)):
    if is_staff(u) and not can_change(u):
        raise HTTPException(status_code=403, detail="Read-only access")
    subj = _subject(db, key, u)
    if body.dob > _today():
        raise HTTPException(status_code=422, detail="The date of birth cannot be in the future.")
    if subj["family"]:
        m = db.query(FmMember).filter(FmMember.id == int(key.split(":")[1])).first()
        m.dob = body.dob
    else:
        b = db.query(ImBirth).filter(ImBirth.subject_key == key).first()
        if b is None:
            db.add(ImBirth(subject_key=key, dob=body.dob))
        else:
            b.dob = body.dob
    db.commit()
    return _card(db, _subject(db, key, u))


class DoseIn(BaseModel):
    schedule_id: Optional[int] = None
    vaccine: str = Field("", max_length=120)
    dose_label: str = Field("", max_length=60)
    given_on: date
    batch_no: str = Field("", max_length=80)
    site: str = Field("", max_length=80)
    note: str = Field("", max_length=1000)


@router.post("/for/{key}/doses", status_code=201)
def record(key: str, body: DoseIn, db: Session = Depends(get_db), u=Depends(get_current_user)):
    """Staff record a dose; a person records one given elsewhere, marked reported."""
    if not (can_change(u) or _is_customer(u)):
        raise HTTPException(status_code=403, detail="Read-only access")
    subj = _subject(db, key, u)
    if body.given_on > _today():
        raise HTTPException(status_code=422, detail="The day cannot be in the future.")
    if subj["dob"] and body.given_on < subj["dob"]:
        raise HTTPException(status_code=422, detail="The day is before the date of birth.")
    vaccine, label = body.vaccine.strip(), body.dose_label.strip()
    if body.schedule_id is not None:
        s = db.query(ImSchedule).filter(ImSchedule.id == body.schedule_id).first()
        if s is None:
            raise HTTPException(status_code=422, detail="Choose a dose from the schedule.")
        vaccine, label = s.vaccine, s.dose_label or label
    if not vaccine:
        raise HTTPException(status_code=422, detail="Vaccine cannot be empty.")
    d = ImDose(subject_key=key, schedule_id=body.schedule_id, vaccine=vaccine, dose_label=label,
               given_on=body.given_on, batch_no=body.batch_no.strip(), site=body.site.strip(), note=body.note.strip(),
               reported=not is_staff(u), recorded_by=_uid(u), recorded_by_name=_name(u)[:200])
    db.add(d)
    db.commit()
    return _card(db, subj)


class VoidIn(BaseModel):
    reason: str = Field(min_length=1, max_length=500)


@router.post("/doses/{did}/void")
def void(did: int, body: VoidIn, db: Session = Depends(get_db), u=Depends(get_current_user)):
    """A wrong entry is voided with a reason, never erased. A person may void only what they reported."""
    d = db.query(ImDose).filter(ImDose.id == did, ImDose.voided.is_(False)).first()
    if d is None:
        raise HTTPException(status_code=404, detail="Not found.")
    subj = _subject(db, d.subject_key, u)
    if not (can_change(u) or (_is_customer(u) and d.reported and d.recorded_by == _uid(u))):
        raise HTTPException(status_code=403, detail="Not allowed.")
    d.voided, d.void_reason = True, _clean(body.reason, "Reason")
    db.commit()
    return _card(db, subj)
