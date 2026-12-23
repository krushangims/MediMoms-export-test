"""Children, their measurements, and the LMS reference rows the clinic uploads."""
from datetime import datetime

from sqlalchemy import Boolean, Column, Date, DateTime, Float, Integer, String

from database import Base


class GrChild(Base):
    __tablename__ = "gr_children"
    id = Column(Integer, primary_key=True, index=True)
    owner_id = Column(String(64), index=True, nullable=False)     # the parent (a customer of the app)
    owner_name = Column(String(200), default="")
    name = Column(String(120), nullable=False)
    birth_date = Column(Date, nullable=False)
    sex = Column(String(6), nullable=False)                       # male | female
    created_by_name = Column(String(200), default="")
    created_at = Column(DateTime, default=datetime.utcnow)


class GrMeasure(Base):
    __tablename__ = "gr_measures"
    id = Column(Integer, primary_key=True, index=True)
    child_id = Column(Integer, index=True, nullable=False)
    measured_on = Column(Date, nullable=False)
    weight_kg = Column(Float, nullable=True)
    length_cm = Column(Float, nullable=True)                      # length lying down, or standing height
    head_cm = Column(Float, nullable=True)
    note = Column(String(300), default="")
    entered_by_id = Column(String(64), default="")
    entered_by_name = Column(String(200), default="")
    by_staff = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class GrRef(Base):
    __tablename__ = "gr_refs"
    id = Column(Integer, primary_key=True, index=True)
    measure = Column(String(8), index=True, nullable=False)       # weight | length | head
    sex = Column(String(6), index=True, nullable=False)
    age_months = Column(Float, nullable=False)
    l = Column(Float, nullable=False)                             # noqa: E741 - the table's own column name
    m = Column(Float, nullable=False)
    s = Column(Float, nullable=False)
    source = Column(String(200), nullable=False)
    uploaded_by_name = Column(String(200), default="")
    uploaded_at = Column(DateTime, default=datetime.utcnow)
