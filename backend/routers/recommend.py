"""Personalized recommendations: the care team's rules, fired by each person's own figures, with the reason."""
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models.recommend import RcMeta, RcPin, RcRule

try:   # the AI assistant's model client, when the app has it
    import llm
except Exception:  # noqa: BLE001
    llm = None

router = APIRouter(tags=["Recommendations"])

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

CARE_ROLES = ["admin", "clinician", "doctor", "nurse"]   # the brief's roles that reach health records; none named: every staff role
WITH_DIARY = False   # the app has the sleep diary: the general sleep-hygiene rules are set up
MIN_NIGHTS = 3
# measure -> (label, unit, where it comes from)
METRICS = {
    "avg_efficiency_pct": ("average sleep efficiency", "%", "diary"),
    "avg_total_sleep_h": ("average total sleep", " h", "diary"),
    "avg_latency_min": ("average time to fall asleep", " min", "diary"),
    "avg_wakeups": ("average wake-ups a night", "", "diary"),
    "avg_waso_min": ("average time awake in the night", " min", "diary"),
    "avg_quality": ("average sleep quality (1-5)", "", "diary"),
    "avg_nap_min": ("average nap", " min", "diary"),
    "bedtime_spread_min": ("how much your bedtime moves", " min", "diary"),
    "late_caffeine_nights": ("nights with caffeine after 2 pm", "", "diary"),
    "alcohol_nights": ("nights with alcohol", "", "diary"),
    "device_sleep_h": ("average sleep from your device", " h", "devices"),
    "device_steps": ("average daily steps from your device", "", "devices"),
}
GENERAL = [   # general sleep-hygiene guidance, set up for the clinic to review, edit or switch off
    ("avg_efficiency_pct", "<", 85, 7, "Keep your time in bed close to the time you sleep: go to bed when sleepy, and get up if you cannot sleep after about 20 minutes."),
    ("bedtime_spread_min", ">", 60, 14, "Go to bed and get up at about the same time every day, weekends too."),
    ("late_caffeine_nights", ">=", 3, 7, "Have your last coffee, tea, cola or energy drink before 2 pm."),
    ("avg_nap_min", ">", 30, 7, "Keep daytime naps short (under 30 minutes) and before mid-afternoon."),
]
SYSTEM = ("Rewrite these tips in plain, friendly words for the person they are for. Keep every tip and its "
          "reason; add no new advice, no diagnosis and no medicines. Be brief.")
_calls = defaultdict(deque)


def is_customer(u) -> bool:
    return _norm(_get(u, "role")) in {_norm(r) for r in CUSTOMER_ROLES}


def _is_read_only(u) -> bool:
    return _norm(_get(u, "role")) in {_norm(r) for r in READ_ONLY_ROLES}


def is_care(u) -> bool:
    if is_customer(u):
        return False
    return _is_admin(u) or _norm(_get(u, "role")) in {_norm(r) for r in (CARE_ROLES or STAFF_ROLES)}


def may_write(u) -> bool:
    return is_care(u) and not _is_read_only(u)


def care_reader(u=Depends(get_current_user)):
    if not (is_care(u) or (is_staff(u) and _is_read_only(u))):
        raise HTTPException(status_code=403, detail="Only the care team can do that.")
    return u


def care_writer(u=Depends(get_current_user)):
    if not may_write(u):
        raise HTTPException(status_code=403, detail="Only the care team can do that.")
    return u


def person_only(u=Depends(get_current_user)):
    if not is_customer(u):
        raise HTTPException(status_code=403, detail="These are a person's own tips.")
    return u


def _name(u) -> str:
    return str(_get(u, "full_name") or " ".join(x for x in (_get(u, "first_name"), _get(u, "last_name")) if x)
               or _get(u, "email") or "")


def _user_model():
    try:
        from models.user import User
        return User
    except Exception:
        return None


def _people(db) -> dict:
    User = _user_model()
    return {} if User is None else {str(x.id): x for x in db.query(User).all() if is_customer(x)}


def _seed(db) -> None:
    """The general rules, once, and only with the sleep diary; deleting them later does not bring them back."""
    if not WITH_DIARY or db.query(RcMeta).filter(RcMeta.key == "seeded").first() is not None:
        return
    for metric, cmp_, thr, days, tip in GENERAL:
        db.add(RcRule(metric=metric, comparator=cmp_, threshold=thr, window_days=days, tip=tip, general=True,
                      updated_by="General guidance"))
    db.add(RcMeta(key="seeded", value=datetime.utcnow().isoformat()))
    db.commit()


# ── the person's own measures ──

def _diary(db, person_id: str, days: int) -> dict:
    try:
        from routers.sleep_diary import person_summary
    except Exception:  # noqa: BLE001 - no sleep diary in this app
        return {}
    s = person_summary(db, person_id, days)
    if s.get("avg_total_sleep_min") is not None:
        s["avg_total_sleep_h"] = round(s["avg_total_sleep_min"] / 60, 1)
    return s


def _devices(db, person_id: str, days: int) -> dict:
    try:
        from models.devices import Reading
    except Exception:  # noqa: BLE001 - no devices in this app
        return {}
    since = datetime.utcnow() - timedelta(days=days)
    out = {}
    for kind, key in (("sleep", "device_sleep_h"), ("steps", "device_steps")):
        rows = db.query(Reading).filter(Reading.person_id == str(person_id), Reading.kind == kind,
                                        Reading.measured_at >= since).all()
        by_day = defaultdict(float)
        for r in rows:
            if r.value is not None and r.measured_at is not None:
                by_day[r.measured_at.date()] += float(r.value)
        if by_day:
            out[key] = round(sum(by_day.values()) / len(by_day), 1)
            out[key + "_nights"] = len(by_day)
    return out


def _measures(db, person_id: str, days: int) -> dict:
    m = _diary(db, person_id, days)
    d = _devices(db, person_id, days)
    out = {k: v for k, v in m.items()}
    out.update(d)
    out["_nights"] = {"diary": m.get("nights", 0), "devices": max(d.get("device_sleep_h_nights", 0), d.get("device_steps_nights", 0))}
    return out


def _fires(value: float, cmp_: str, thr: float) -> bool:
    return {"<": value < thr, "<=": value <= thr, ">": value > thr, ">=": value >= thr}[cmp_]


def _fmt(v: float) -> str:
    return str(int(v)) if float(v).is_integer() else str(round(v, 1))


def tips_for(db, person_id: str) -> dict:
    """Every active rule against the person's own figures: the tips that fire with why, and the ones still waiting for nights."""
    _seed(db)
    rules = db.query(RcRule).filter(RcRule.active.is_(True)).order_by(RcRule.id.asc()).all()
    cache, fired, waiting = {}, [], []
    for r in rules:
        if r.metric not in METRICS:
            continue
        if r.window_days not in cache:
            cache[r.window_days] = _measures(db, person_id, r.window_days)
        m = cache[r.window_days]
        label, unit, src = METRICS[r.metric]
        nights = m["_nights"].get(src, 0)
        value = m.get(r.metric)
        if value is None or nights < MIN_NIGHTS:
            waiting.append({"rule_id": r.id, "metric": r.metric, "label": label, "window_days": r.window_days,
                            "nights": nights, "needed": MIN_NIGHTS})
            continue
        if _fires(float(value), r.comparator, r.threshold):
            word = {"<": "below", "<=": "at or below", ">": "above", ">=": "at or above"}[r.comparator]
            why = (f"Your {label} over the last {r.window_days} nights was {_fmt(value)}{unit}, "
                   f"{word} {_fmt(r.threshold)}{unit}.")
            fired.append({"rule_id": r.id, "tip": r.tip, "why": why, "metric": r.metric, "label": label,
                          "value": value, "comparator": r.comparator, "threshold": r.threshold,
                          "window_days": r.window_days, "nights": nights, "general": r.general})
    pins = (db.query(RcPin).filter(RcPin.person_id == str(person_id), RcPin.active.is_(True))
            .order_by(RcPin.created_at.desc()).all())
    return {"tips": fired, "waiting": waiting,
            "pinned": [{"id": p.id, "tip": p.tip, "by_name": p.by_name, "created_at": _iso(p.created_at)} for p in pins]}


def _rule_out(r: RcRule) -> dict:
    label, unit, src = METRICS.get(r.metric, (r.metric, "", ""))
    return {"id": r.id, "metric": r.metric, "label": label, "unit": unit.strip(), "source": src, "comparator": r.comparator,
            "threshold": r.threshold, "window_days": r.window_days, "tip": r.tip, "general": r.general, "active": r.active,
            "updated_by": r.updated_by, "updated_at": _iso(r.updated_at)}


def _ai_status() -> dict:
    on = bool(llm) and llm.llm_enabled()
    return {"available": bool(llm), "enabled": on, "model": llm.model_name() if on else "rule-based"}


@router.get("/status")
def status(u=Depends(get_current_user)):
    return {"is_person": is_customer(u), "can_manage": may_write(u),
            "is_care": is_care(u) or (is_staff(u) and _is_read_only(u)), "ai": _ai_status()}


@router.get("/metrics")
def metrics(u=Depends(get_current_user)):
    return [{"key": k, "label": v[0], "unit": v[1].strip(), "source": v[2]} for k, v in METRICS.items()]


@router.get("/people")
def people(db: Session = Depends(get_db), u=Depends(care_reader)):
    return sorted(({"id": k, "name": _name(p) or k} for k, p in _people(db).items()), key=lambda x: x["name"].lower())


class RuleIn(BaseModel):
    metric: str = Field(min_length=2, max_length=40)
    comparator: Literal["<", "<=", ">", ">="]
    threshold: float = Field(ge=-100000, le=1000000)
    window_days: int = Field(7, ge=3, le=90)
    tip: str = Field(min_length=5, max_length=1000)
    active: bool = True


class PinIn(BaseModel):
    person_id: str = Field(min_length=1, max_length=64)
    tip: str = Field(min_length=5, max_length=1000)


def _check_metric(m: str) -> None:
    if m not in METRICS:
        raise HTTPException(status_code=422, detail="Choose a measure this app works out")


@router.get("/rules")
def rules(db: Session = Depends(get_db), u=Depends(care_reader)):
    _seed(db)
    return [_rule_out(r) for r in db.query(RcRule).order_by(RcRule.active.desc(), RcRule.id.asc()).all()]


@router.post("/rules", status_code=201)
def add_rule(body: RuleIn, db: Session = Depends(get_db), u=Depends(care_writer)):
    _check_metric(body.metric)
    r = RcRule(metric=body.metric, comparator=body.comparator, threshold=body.threshold, window_days=body.window_days,
               tip=_clean(body.tip, "Tip"), active=body.active, general=False, updated_by=_name(u)[:200])
    db.add(r)
    db.commit()
    return _rule_out(r)


@router.put("/rules/{rid}")
def edit_rule(rid: int, body: RuleIn, db: Session = Depends(get_db), u=Depends(care_writer)):
    _check_metric(body.metric)
    r = db.query(RcRule).filter(RcRule.id == rid).first()
    if r is None:
        raise HTTPException(status_code=404, detail="No such rule")
    r.metric, r.comparator, r.threshold, r.window_days = body.metric, body.comparator, body.threshold, body.window_days
    r.tip, r.active = _clean(body.tip, "Tip"), body.active
    r.general = False                     # edited by the clinic: it is their rule now
    r.updated_by, r.updated_at = _name(u)[:200], datetime.utcnow()
    db.commit()
    return _rule_out(r)


@router.delete("/rules/{rid}")
def delete_rule(rid: int, db: Session = Depends(get_db), u=Depends(care_writer)):
    r = db.query(RcRule).filter(RcRule.id == rid).first()
    if r is None:
        raise HTTPException(status_code=404, detail="No such rule")
    db.delete(r)
    db.commit()
    return {"deleted": rid}


@router.get("/for/{person_id}")
def preview(person_id: str, db: Session = Depends(get_db), u=Depends(care_reader)):
    """What fires for one person right now: the care team's preview."""
    if person_id not in _people(db):
        raise HTTPException(status_code=404, detail="No such person")
    return tips_for(db, person_id)


@router.post("/pins", status_code=201)
def pin(body: PinIn, db: Session = Depends(get_db), u=Depends(care_writer)):
    who = _people(db).get(body.person_id)
    if who is None:
        raise HTTPException(status_code=422, detail="Choose whose tip this is")
    p = RcPin(person_id=body.person_id, person_name=(_name(who) or body.person_id)[:200], tip=_clean(body.tip, "Tip"),
              by_name=_name(u)[:200])
    db.add(p)
    db.commit()
    return {"id": p.id, "tip": p.tip, "by_name": p.by_name, "created_at": _iso(p.created_at)}


@router.delete("/pins/{pid}")
def unpin(pid: int, db: Session = Depends(get_db), u=Depends(care_writer)):
    p = db.query(RcPin).filter(RcPin.id == pid).first()
    if p is None:
        raise HTTPException(status_code=404, detail="No such tip")
    p.active = False
    db.commit()
    return {"removed": pid}


@router.get("/mine")
def mine(db: Session = Depends(get_db), u=Depends(person_only)):
    return tips_for(db, _uid(u))


@router.post("/mine/plain")
def plain(db: Session = Depends(get_db), u=Depends(person_only)):
    """The person's own tips in plain words; the tips are decided above, the model only rewords them."""
    q = _calls[_uid(u)]
    now = time.time()
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= 5:
        raise HTTPException(status_code=429, detail="Too many requests; wait a minute")
    q.append(now)
    t = tips_for(db, _uid(u))
    lines = [f"- {x['tip']} (Why: {x['why']})" for x in t["tips"]] + [f"- {x['tip']} (from your care team)" for x in t["pinned"]]
    facts = "\n".join(lines)
    if not lines:
        return {"text": "", "model": "rule-based", "is_mock": True}
    if llm is None:
        return {"text": facts, "model": "rule-based", "is_mock": True}
    text, model, mock = llm.complete(facts, system=SYSTEM, max_tokens=350, fallback=lambda: facts)
    return {"text": text, "model": model, "is_mock": mock}
