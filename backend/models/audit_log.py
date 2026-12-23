import uuid
from datetime import datetime
from sqlalchemy import Column, String, Text, DateTime, Integer
from sqlalchemy.dialects.postgresql import UUID
from database import Base


class AuditLog(Base):
    """Audit trail scaffolded against HIPAA § 164.312(b) — one row per API request."""
    __tablename__ = "audit_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    timestamp = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)
    user_id = Column(String(255), nullable=True, index=True)
    user_email = Column(String(255), nullable=True)
    user_role = Column(String(100), nullable=True)
    action = Column(String(50), nullable=False, index=True)  # CREATE, READ, UPDATE, DELETE
    resource_type = Column(String(100), nullable=False, index=True)  # Patient, Order, etc.
    resource_id = Column(String(255), nullable=True)
    ip_address = Column(String(45), nullable=True)
    user_agent = Column(String(500), nullable=True)
    details = Column(Text, nullable=True)  # JSON string with additional context
    phi_accessed = Column(String(10), default="no")  # yes/no — flags PHI access
    status_code = Column(Integer, nullable=True)
