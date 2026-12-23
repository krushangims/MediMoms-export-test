"""Each person's own period log and pregnancy dates. Highly sensitive: only the person writes the log."""
from datetime import datetime

from sqlalchemy import Column, Date, DateTime, Integer, String, Text

from database import Base


class CyPeriod(Base):
    __tablename__ = "cy_periods"
    id = Column(Integer, primary_key=True, index=True)
    person_id = Column(String(64), index=True, nullable=False)
    start_day = Column(Date, nullable=False)
    end_day = Column(Date, nullable=True)             # empty while it lasts
    flow = Column(String(10), default="")             # spotting | light | medium | heavy | ""
    symptoms = Column(Text, default="[]")             # JSON list from the fixed list
    note = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow)


class CyPregnancy(Base):
    __tablename__ = "cy_pregnancies"
    id = Column(Integer, primary_key=True, index=True)
    person_id = Column(String(64), index=True, nullable=False)
    status = Column(String(10), default="active", nullable=False)   # active | ended
    lmp = Column(Date, nullable=True)                 # given by the person
    confirmed_due = Column(Date, nullable=True)       # set by a clinician; wins over the LMP
    confirmed_note = Column(Text, default="")
    confirmed_by_name = Column(String(200), default="")
    confirmed_at = Column(DateTime, nullable=True)
    ended_on = Column(Date, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow)
