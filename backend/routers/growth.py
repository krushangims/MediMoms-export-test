"""Child growth: measurements by age, and percentiles from an LMS table the clinic uploads."""
import csv
import io
import math
from datetime import date, datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models.growth import GrChild, GrMeasure, GrRef

router = APIRouter(tags=["Growth charts"])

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

MEASURES = ("weight", "length", "head")
FIELD = {"weight": "weight_kg", "length": "length_cm", "head": "head_cm"}
LIMITS = {"weight": (0.2, 200.0), "length": (20.0, 230.0), "head": (15.0, 70.0)}
MEASURE_NAMES = {"weight": "weight", "length": "length", "height": "length", "length_height": "length",
                 "head": "head", "head_circumference": "head", "hc": "head"}
SEXES = {"male": "male", "m": "male", "boy": "male", "female": "female", "f": "female", "girl": "female"}
COLUMNS = ("measure", "sex", "age_months", "l", "m", "s", "source")
DAYS_PER_MONTH = 365.25 / 12
MAX_CSV = 2_000_000
MAX_ROWS = 20000


def _age_months(born: date, on: date) -> float:
    return round((on - born).days / DAYS_PER_MONTH, 2)


def _lms_at(rows: list, age: float):
    """(L, M, S, source) at `age`: straight-line between the two nearest table ages; None outside the table."""
    if not rows or age < rows[0].age_months or age > rows[-1].age_months:
        return None
    for i, a in enumerate(rows):
        if a.age_months == age:
            return a.l, a.m, a.s, a.source
        b = rows[i + 1] if i + 1 < len(rows) else None
        if b is not None and a.age_months < age < b.age_months:
            f = (age - a.age_months) / (b.age_months - a.age_months)
            return a.l + f * (b.l - a.l), a.m + f * (b.m - a.m), a.s + f * (b.s - a.s), a.source
    return None


def _z(x: float, l: float, m: float, s: float) -> Optional[float]:  # noqa: E741
    if x <= 0 or m <= 0 or s <= 0:
        return None
    if abs(l) < 1e-9:
        return math.log(x / m) / s
    return ((x / m) ** l - 1) / (l * s)


def _percentile(z: float) -> float:
    return 50.0 * (1.0 + math.erf(z / math.sqrt(2.0)))


def _refs(db, sex: str) -> dict:
    out: dict = {}
    for r in db.query(GrRef).filter(GrRef.sex == sex).order_by(GrRef.measure, GrRef.age_months).all():
        out.setdefault(r.measure, []).append(r)
    return out


def _value(x, rows: list, age: float) -> dict:
    lms = _lms_at(rows, age)
    z = _z(x, *lms[:3]) if lms else None
    if z is None:
        return {"value": x, "z": None, "percentile": None, "source": None}
    return {"value": x, "z": round(z, 2), "percentile": round(_percentile(z), 1), "source": lms[3]}


def _child_out(c: GrChild, staff: bool) -> dict:
    d = {"id": c.id, "name": c.name, "birth_date": c.birth_date.isoformat(), "sex": c.sex,
         "created_at": _iso(c.created_at)}
    if staff:
        d.update(owner_id=c.owner_id, owner_name=c.owner_name)
    return d


def _points(db, c: GrChild) -> dict:
    refs = _refs(db, c.sex)
    rows = (db.query(GrMeasure).filter(GrMeasure.child_id == c.id)
            .order_by(GrMeasure.measured_on, GrMeasure.id).all())
    pts = []
    for r in rows:
        age = _age_months(c.birth_date, r.measured_on)
        vals = {k: _value(getattr(r, FIELD[k]), refs.get(k, []), age)
                for k in MEASURES if getattr(r, FIELD[k]) is not None}
        pts.append({"id": r.id, "measured_on": r.measured_on.isoformat(), "age_months": age, "values": vals,
                    "note": r.note or "", "entered_by_name": r.entered_by_name, "by_staff": r.by_staff,
                    "entered_by_id": r.entered_by_id})
    return {"points": pts, "refs": {k: bool(refs.get(k)) for k in MEASURES}}


def _child_for(db, cid: int, u) -> GrChild:
    """The child, when this person may see it: staff see every child, a parent only their own (others: 404)."""
    if not is_staff(u) and not _is_customer(u):
        raise HTTPException(status_code=403, detail="Only staff and parents can see growth charts.")
    c = db.query(GrChild).filter(GrChild.id == cid).first()
    if c is None or (not is_staff(u) and c.owner_id != _uid(u)):
        raise HTTPException(status_code=404, detail="Not found.")
    return c


def _may_write(u) -> None:
    if is_staff(u) and not can_change(u):
        raise HTTPException(status_code=403, detail="Only staff can do that.")


@router.get("/people")
def people(q: str = Query("", max_length=80), db: Session = Depends(get_db), u=Depends(staff_only)):
    return _people(db, q)


@router.get("/children")
def children(person_id: str = Query("", max_length=64), db: Session = Depends(get_db), u=Depends(get_current_user)):
    q = db.query(GrChild)
    if is_staff(u):
        if person_id:
            q = q.filter(GrChild.owner_id == person_id)
    elif _is_customer(u):
        q = q.filter(GrChild.owner_id == _uid(u))
    else:
        raise HTTPException(status_code=403, detail="Only staff and parents can see growth charts.")
    return [_child_out(c, is_staff(u)) for c in q.order_by(GrChild.name).limit(500).all()]


class ChildIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    birth_date: date
    sex: str = Field(pattern=r"^(male|female)$")
    person_id: str = Field("", max_length=64)


def _check_birth(d: date) -> None:
    today = date.today()
    if d > today or (today - d).days > 366 * 19:
        raise HTTPException(status_code=422, detail="Check the date of birth.")


@router.post("/children", status_code=201)
def add_child(body: ChildIn, db: Session = Depends(get_db), u=Depends(get_current_user)):
    _check_birth(body.birth_date)
    if is_staff(u):
        _may_write(u)
        who = _person(db, body.person_id)
        if who is None:
            raise HTTPException(status_code=422, detail="Choose the parent.")
        owner_id, owner_name = _uid(who), _name(who)
    elif _is_customer(u):
        owner_id, owner_name = _uid(u), _name(u)
    else:
        raise HTTPException(status_code=403, detail="Only staff and parents can add a child.")
    c = GrChild(owner_id=owner_id, owner_name=owner_name[:200], name=_clean(body.name, "Name")[:120],
                birth_date=body.birth_date, sex=body.sex, created_by_name=_name(u)[:200])
    db.add(c)
    db.commit()
    return _child_out(c, is_staff(u))


@router.put("/children/{cid}")
def edit_child(cid: int, body: ChildIn, db: Session = Depends(get_db), u=Depends(get_current_user)):
    c = _child_for(db, cid, u)
    _may_write(u)
    _check_birth(body.birth_date)
    first = db.query(GrMeasure).filter(GrMeasure.child_id == c.id).order_by(GrMeasure.measured_on).first()
    if first is not None and first.measured_on < body.birth_date:
        raise HTTPException(status_code=422, detail="A measurement is dated before that birth date.")
    c.name, c.birth_date, c.sex = _clean(body.name, "Name")[:120], body.birth_date, body.sex
    db.commit()
    return _child_out(c, is_staff(u))


@router.get("/children/{cid}")
def child(cid: int, db: Session = Depends(get_db), u=Depends(get_current_user)):
    c = _child_for(db, cid, u)
    return {"child": _child_out(c, is_staff(u)), **_points(db, c)}


class MeasureIn(BaseModel):
    measured_on: date
    weight_kg: Optional[float] = None
    length_cm: Optional[float] = None
    head_cm: Optional[float] = None
    note: str = Field("", max_length=300)


@router.post("/children/{cid}/measurements", status_code=201)
def add_measure(cid: int, body: MeasureIn, db: Session = Depends(get_db), u=Depends(get_current_user)):
    c = _child_for(db, cid, u)
    _may_write(u)
    if body.measured_on < c.birth_date or body.measured_on > date.today():
        raise HTTPException(status_code=422, detail="The date must be between the birth date and today.")
    vals = {k: getattr(body, FIELD[k]) for k in MEASURES}
    if all(v is None for v in vals.values()):
        raise HTTPException(status_code=422, detail="Enter at least one measurement.")
    for k, v in vals.items():
        if v is not None and (not math.isfinite(v) or not LIMITS[k][0] <= v <= LIMITS[k][1]):
            raise HTTPException(status_code=422, detail="A measurement is out of range.")
    r = GrMeasure(child_id=c.id, measured_on=body.measured_on, note=body.note.strip(), entered_by_id=_uid(u),
                  entered_by_name=_name(u)[:200], by_staff=is_staff(u), **{FIELD[k]: v for k, v in vals.items()})
    db.add(r)
    db.commit()
    return {"id": r.id, **_points(db, c)}


@router.delete("/measurements/{mid}")
def delete_measure(mid: int, db: Session = Depends(get_db), u=Depends(get_current_user)):
    r = db.query(GrMeasure).filter(GrMeasure.id == mid).first()
    if r is None:
        raise HTTPException(status_code=404, detail="Not found.")
    _child_for(db, r.child_id, u)
    _may_write(u)
    if not is_staff(u) and r.entered_by_id != _uid(u):
        raise HTTPException(status_code=403, detail="Only staff can remove a clinic measurement.")
    db.delete(r)
    db.commit()
    return {"ok": True}


# ── reference tables ──

def _ref_summary(db) -> list:
    groups: dict = {}
    for r in db.query(GrRef).order_by(GrRef.measure, GrRef.sex, GrRef.age_months).all():
        g = groups.setdefault((r.measure, r.sex), {"measure": r.measure, "sex": r.sex, "rows": 0, "from_months": r.age_months,
                                                   "to_months": r.age_months, "source": r.source,
                                                   "uploaded_by_name": r.uploaded_by_name, "uploaded_at": _iso(r.uploaded_at)})
        g["rows"] += 1
        g["to_months"] = r.age_months
    return list(groups.values())


@router.get("/references")
def references(db: Session = Depends(get_db), u=Depends(staff_only)):
    return {"items": _ref_summary(db), "can_upload": _is_admin(u)}


def _bad(n: int, why: str):
    raise HTTPException(status_code=422, detail="Row %d: %s" % (n, why))


def _parse(text: str) -> list:
    reader = csv.DictReader(io.StringIO(text.lstrip("\ufeff")))
    heads = {str(h or "").strip().lower(): h for h in (reader.fieldnames or [])}
    missing = [c for c in COLUMNS if c not in heads]
    if missing:
        raise HTTPException(status_code=422, detail="Missing columns: " + ", ".join(missing))
    rows, seen = [], set()
    for n, raw in enumerate(reader, start=2):
        cell = {c: str(raw.get(heads[c]) or "").strip() for c in COLUMNS}
        if not any(cell.values()):
            continue
        measure = MEASURE_NAMES.get(cell["measure"].lower().replace(" ", "_").replace("/", "_"))
        if measure is None:
            _bad(n, "measure must be weight, length or head.")
        sex = SEXES.get(cell["sex"].lower())
        if sex is None:
            _bad(n, "sex must be male or female.")
        try:
            age, l, m, s = (float(cell[c]) for c in ("age_months", "l", "m", "s"))  # noqa: E741
        except ValueError:
            _bad(n, "age_months, L, M and S must be numbers.")
        if not all(math.isfinite(v) for v in (age, l, m, s)) or not 0 <= age <= 240 or m <= 0 or s <= 0 or abs(l) > 10:
            _bad(n, "a number is out of range (age 0-240, M and S above 0).")
        if not cell["source"]:
            _bad(n, "source is empty.")
        if (measure, sex, age) in seen:
            _bad(n, "the same measure, sex and age is in the file twice.")
        seen.add((measure, sex, age))
        rows.append({"measure": measure, "sex": sex, "age_months": age, "l": l, "m": m, "s": s,
                     "source": cell["source"][:200]})
        if len(rows) > MAX_ROWS:
            raise HTTPException(status_code=413, detail="Too many rows.")
    if not rows:
        raise HTTPException(status_code=422, detail="The file has no rows.")
    return rows


class RefIn(BaseModel):
    csv: str = Field(min_length=1, max_length=MAX_CSV)


@router.post("/references", status_code=201)
def upload(body: RefIn, db: Session = Depends(get_db), u=Depends(staff_writer)):
    """An admin uploads the official table; each measure and sex in the file replaces the one held."""
    if not _is_admin(u):
        raise HTTPException(status_code=403, detail="Only an admin can upload a reference table.")
    rows = _parse(body.csv)
    who, now = _name(u)[:200], datetime.utcnow()
    for measure, sex in {(r["measure"], r["sex"]) for r in rows}:
        db.query(GrRef).filter(GrRef.measure == measure, GrRef.sex == sex).delete()
    for r in rows:
        db.add(GrRef(uploaded_by_name=who, uploaded_at=now, **r))
    db.commit()
    return {"saved": len(rows), "items": _ref_summary(db)}


@router.delete("/references/{measure}/{sex}")
def remove_reference(measure: str, sex: str, db: Session = Depends(get_db), u=Depends(staff_writer)):
    if not _is_admin(u):
        raise HTTPException(status_code=403, detail="Only an admin can remove a reference table.")
    gone = db.query(GrRef).filter(GrRef.measure == measure, GrRef.sex == sex).delete()
    if not gone:
        raise HTTPException(status_code=404, detail="Not found.")
    db.commit()
    return {"ok": True}
