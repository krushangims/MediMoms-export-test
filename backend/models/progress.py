"""Measures, and each person's values over time."""
from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, Float, Integer, String

from database import Base


class ProgressMeasure(Base):
    __tablename__ = "progress_measures"

    id = Column(Integer, primary_key=True, index=True)
    key = Column(String(48), unique=True, index=True, nullable=False)
    label = Column(String(120), nullable=False)
    i18n = Column(String(64), default="")
    unit = Column(String(16), default="")
    kind = Column(String(10), default="number")      # scale | number | yes_no
    low = Column(Float, nullable=False)
    high = Column(Float, nullable=False)
    goal = Column(Float, nullable=True)              # the staff's decision; never invented
    active = Column(Boolean, default=True, nullable=False)
    created_by = Column(String(64), default="")


class ProgressEntry(Base):
    __tablename__ = "progress_entries"

    id = Column(Integer, primary_key=True, index=True)
    person_id = Column(String(64), index=True, nullable=False)
    measure_key = Column(String(48), index=True, nullable=False)
    value = Column(Float, nullable=False)
    at = Column(DateTime, index=True, nullable=False)    # UTC
    entered_by = Column(String(64), default="")
    created_at = Column(DateTime, default=datetime.utcnow)
