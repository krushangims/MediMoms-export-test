"""Recommendation rules the care team keeps, and tips pinned for one person."""
from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, Float, Integer, String, Text

from database import Base


class RcRule(Base):
    __tablename__ = "rc_rules"
    id = Column(Integer, primary_key=True, index=True)
    metric = Column(String(40), nullable=False)
    comparator = Column(String(2), nullable=False)       # < <= > >=
    threshold = Column(Float, nullable=False)
    window_days = Column(Integer, default=7, nullable=False)
    tip = Column(Text, nullable=False)
    general = Column(Boolean, default=False, nullable=False)   # set up as general guidance, for the clinic to review
    active = Column(Boolean, default=True, nullable=False)
    updated_by = Column(String(200), default="")
    updated_at = Column(DateTime, default=datetime.utcnow)


class RcPin(Base):
    __tablename__ = "rc_pins"
    id = Column(Integer, primary_key=True, index=True)
    person_id = Column(String(64), index=True, nullable=False)
    person_name = Column(String(200), default="")
    tip = Column(Text, nullable=False)
    by_name = Column(String(200), default="")
    active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class RcMeta(Base):
    __tablename__ = "rc_meta"
    key = Column(String(40), primary_key=True)
    value = Column(String(200), default="")
