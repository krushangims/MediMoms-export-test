# middleware/audit.py
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response
from sqlalchemy.orm import Session
from database import get_db
from models import AuditLog
import uuid
import datetime

class AuditMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        try:
            db: Session = next(get_db())
            user_id = None
            if hasattr(request.state, "user") and getattr(request.state, "user", None):
                user_id = getattr(request.state.user, "id", None)
            log = AuditLog(
                id=uuid.uuid4(),
                user_id=user_id,
                path=request.url.path,
                method=request.method,
                status_code=response.status_code,
                timestamp=datetime.datetime.utcnow(),
                ip=request.client.host if request.client else None
            )
            db.add(log)
            db.commit()
        except Exception:
            pass  # Never crash the app for audit logging
        return response
