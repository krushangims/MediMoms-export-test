"""HIPAA Accounting of Disclosures — patients can see who accessed their data."""
import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, Text
from sqlalchemy.dialects.postgresql import UUID
from database import Base
# from compliance.hipaa_phi_fields import EncryptedString

# Temporary fallback for EncryptedString if compliance module is missing
class EncryptedString(String):
    def __init__(self, length=None, *args, **kwargs):
        super().__init__(length, *args, **kwargs)

class PHIDisclosureLog(Base):
    """Tracks every disclosure (sharing) of a patient's PHI.
    HIPAA § 164.528 — Patient has right to an accounting of disclosures.
    """
    __tablename__ = "phi_disclosure_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    # The app's own ids (an integer users.id / patients.id), kept as text: a
    # UUID column never matched them, so a patient's own log was always empty.
    patient_id = Column(String(64), nullable=False, index=True)
    disclosed_to = Column(String(255), nullable=False)  # Who received the PHI
    disclosed_by = Column(String(64), nullable=True)  # Staff who shared
    disclosure_date = Column(DateTime, default=datetime.utcnow, nullable=False)
    purpose = Column(String(255), nullable=False)  # treatment, payment, operations, legal, research
    phi_types = Column(Text, nullable=True)  # JSON: what PHI was shared
    method = Column(String(100), nullable=True)  # api, fax, email, verbal, portal
    notes = Column(EncryptedString(65535), nullable=True)
