"""Auto-generated stub model for Message."""

from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text, func
from database import Base


class Message(Base):
    __tablename__ = "messages"

    id = Column(Integer, primary_key=True, index=True)
    message_id = Column(String, nullable=True, index=True)
    sender_id = Column(String, nullable=True, index=True)
    receiver_id = Column(String, nullable=True, index=True)
    sent_at = Column(DateTime, nullable=True)
    content = Column(String, default="")
    status = Column(String, default="")
    ai_summary = Column(String, default="")
    user_id = Column(Integer, nullable=True, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    def to_dict(self):
        return {c.name: getattr(self, c.name) for c in self.__table__.columns}
