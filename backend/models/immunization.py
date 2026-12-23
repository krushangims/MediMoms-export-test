"""The clinic's immunization schedule, each person's date of birth, and every dose."""
from datetime import datetime

from sqlalchemy import Boolean, Column, Date, DateTime, Integer, String, Text

from database import Base


class ImSchedule(Base):
    __tablename__ = "im_schedule"
    id = Column(Integer, primary_key=True, index=True)
    vaccine = Column(String(120), nullable=False)
    dose_label = Column(String(60), default="")          # "Dose 1", "Booster"
    age_value = Column(Integer, nullable=False)            # due this long after birth
    age_unit = Column(String(6), nullable=False)           # days | weeks | months | years
    window_days = Column(Integer, default=30, nullable=False)   # still "due" this many days after
    notes = Column(Text, default="")
    position = Column(Integer, default=0, nullable=False)
    active = Column(Boolean, default=True, nullable=False)


class ImBirth(Base):
    """The date of birth of a person (u:<id>) when the user table has none."""
    __tablename__ = "im_births"
    id = Column(Integer, primary_key=True, index=True)
    subject_key = Column(String(80), unique=True, nullable=False)
    dob = Column(Date, nullable=False)


class ImDose(Base):
    __tablename__ = "im_doses"
    id = Column(Integer, primary_key=True, index=True)
    subject_key = Column(String(80), index=True, nullable=False)   # u:<user id> | f:<family member id>
    schedule_id = Column(Integer, index=True, nullable=True)
    vaccine = Column(String(120), nullable=False)
    dose_label = Column(String(60), default="")
    given_on = Column(Date, nullable=False)
    batch_no = Column(String(80), default="")
    site = Column(String(80), default="")
    note = Column(Text, default="")
    reported = Column(Boolean, default=False, nullable=False)       # entered by the person, not the clinic
    recorded_by = Column(String(64), default="")
    recorded_by_name = Column(String(200), default="")
    created_at = Column(DateTime, default=datetime.utcnow)
    voided = Column(Boolean, default=False, nullable=False)
    void_reason = Column(Text, default="")
