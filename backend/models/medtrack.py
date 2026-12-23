"""Medicine schedules, and each dose somebody marked."""
from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, Integer, String, Text, UniqueConstraint

from database import Base


class MedSchedule(Base):
    __tablename__ = "med_schedules"
    id = Column(Integer, primary_key=True, index=True)
    person_ref = Column(String(64), index=True, nullable=False)
    person_name = Column(String(200), default="")
    drug = Column(String(200), nullable=False)
    dose = Column(String(120), default="")
    times = Column(Text, default="[]")                 # JSON: ["08:00", "20:00"], the app's wall clock
    start_date = Column(String(10), nullable=False)    # YYYY-MM-DD
    end_date = Column(String(10), default="")          # last day; empty: until stopped
    created_local = Column(String(16), nullable=False) # a dose due before this was never scheduled
    prescription_id = Column(Integer, nullable=True, index=True)
    active = Column(Boolean, default=True, nullable=False)
    stopped_local = Column(String(16), default="")     # no dose is due after this
    created_by = Column(String(64), default="")
    created_at = Column(DateTime, default=datetime.utcnow)


class DoseEvent(Base):
    __tablename__ = "dose_events"
    __table_args__ = (UniqueConstraint("schedule_id", "scheduled_for", name="uq_dose_event"),)
    id = Column(Integer, primary_key=True, index=True)
    schedule_id = Column(Integer, index=True, nullable=False)
    person_ref = Column(String(64), index=True, nullable=False)
    scheduled_for = Column(String(16), nullable=False)  # YYYY-MM-DD HH:MM, the app's wall clock
    state = Column(String(10), nullable=False)          # taken | missed
    reason = Column(String(300), default="")
    marked_at = Column(DateTime, default=datetime.utcnow)
