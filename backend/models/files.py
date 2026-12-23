"""Files kept in the app's own database, and who did what with them."""
from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, Integer, LargeBinary, String
from sqlalchemy.orm import deferred

from database import Base


class StoredFile(Base):
    __tablename__ = "stored_files"

    id = Column(Integer, primary_key=True, index=True)
    owner_id = Column(String(64), index=True, nullable=False)
    owner_is_customer = Column(Boolean, default=False, nullable=False)
    record_type = Column(String(64), default="", index=True)
    record_id = Column(String(64), default="", index=True)
    name = Column(String(200), nullable=False)
    mime = Column(String(120), nullable=False)        # from the file's own bytes
    size = Column(Integer, nullable=False)
    sha256 = Column(String(64), nullable=False)
    data = deferred(Column(LargeBinary, nullable=False))    # lists never load the bytes
    uploaded_by = Column(String(64), nullable=False)
    uploaded_by_name = Column(String(200), default="")
    created_at = Column(DateTime, default=datetime.utcnow, index=True)


class FileEvent(Base):
    """Every upload, download and delete: who and when. Outlives the file."""
    __tablename__ = "file_events"

    id = Column(Integer, primary_key=True, index=True)
    file_id = Column(Integer, index=True, nullable=False)
    action = Column(String(12), nullable=False)       # upload | download | delete
    actor_id = Column(String(64), nullable=False)
    actor_name = Column(String(200), default="")
    at = Column(DateTime, default=datetime.utcnow)
