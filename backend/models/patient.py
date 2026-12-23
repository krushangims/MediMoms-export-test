"""Auto-generated stub model for Patient."""

from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text, func
from database import Base


class Patient(Base):
    __tablename__ = "patients"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(String, nullable=True, index=True)
    first_name = Column(Text, default="")
    last_name = Column(Text, default="")
    date_of_birth = Column(DateTime, nullable=True)
    email = Column(Text, default="")
    phone = Column(Text, default="")
    pregnancy_status = Column(String, default="")
    current_week = Column(Integer, default=0)
    primary_doctor_id = Column(String, nullable=True, index=True)
    user_id = Column(Integer, nullable=True, index=True)
    name = Column(String, default="")
    description = Column(String, default="")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    def to_dict(self):
        return {c.name: getattr(self, c.name) for c in self.__table__.columns}
