"""HIPAA Audit Logging Middleware — one audit_logs row per API request.

Registered by compliance.setup_compliance (compliance/hipaa_audit.py hands
every HTTP request to this class). Each row says who (user id, role), what
(method, path, read or write), when, and the answer's status code. A failed
write is logged and the request goes on: the audit trail never takes the
app down. A successful read of one patient's record is also entered in the
accounting of disclosures (compliance.phi_disclosures.log_phi_access).
"""
import importlib
import json
import os
import re
import time
import logging
from datetime import datetime
from starlette.concurrency import run_in_threadpool
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

logger = logging.getLogger("hipaa_audit")

# Paths that access Protected Health Information
PHI_PATHS = [
    "/api/patients", "/api/records", "/api/prescriptions", "/api/orders",
    "/api/claims", "/api/policies", "/api/tests", "/api/bookings",
    "/api/consultations", "/api/reports", "/api/doctors",
]

# Paths to exclude from audit logging
EXCLUDE_PATHS = ["/health", "/docs", "/redoc", "/openapi.json", "/api/auth/login", "/api/auth/register"]

# Methods that only read. Anything else changes a record.
READ_METHODS = ("GET", "HEAD", "OPTIONS")
# Set on a request once it is audited: registered twice, it still writes one row.
AUDITED_FLAG = "_hipaa_audited"
# GET /api/patients/<id>: one patient's record, read.
PATIENT_READ_PATH = re.compile(r"^/api/patients?/([0-9]+|[0-9a-fA-F-]{32,36})/?$")


def _rbac():
    """compliance/rbac_middleware.py, for its PHI paths and token reader."""
    try:
        return importlib.import_module("compliance.rbac_middleware")
    except Exception:
        return None


def phi_prefixes() -> list:
    """The PHI paths above, the RBAC middleware ones, and the HIPAA routes."""
    prefixes = list(PHI_PATHS) + ["/api/hipaa"]
    rb = _rbac()
    if rb is not None:
        prefixes += list(getattr(rb, "DEFAULT_PHI_PREFIXES", []) or [])
    prefixes += [p.strip() for p in os.getenv("PHI_PATH_PREFIXES", "").split(",") if p.strip()]
    return prefixes


def _caller(request: Request):
    """(user id, email, role) of the caller: the user the RBAC middleware or
    auth put on the request, else the claims of the signed token (no DB read)."""
    state = request.state
    user = getattr(state, "user", None)
    if user is not None:
        if isinstance(user, dict):
            uid, email, role = user.get("id"), user.get("email"), user.get("role")
        else:
            uid, email, role = getattr(user, "id", None), getattr(user, "email", None), getattr(user, "role", None)
        return uid, email, getattr(role, "value", role)
    if getattr(state, "user_id", None) is not None:
        return state.user_id, getattr(state, "user_email", None), getattr(state, "user_role", None)
    rb = _rbac()
    if rb is not None:
        try:
            token = rb._token_from_request(request)
            payload = rb._decode(token) if token else None
            if payload:
                return payload.get("sub"), payload.get("email"), payload.get("role")
        except Exception:
            pass
    return None, None, None


def _record_disclosure(patient_id, user_id, path) -> None:
    """Enter a read of one patient record in the accounting of disclosures."""
    try:
        disclosures = importlib.import_module("compliance.phi_disclosures")
        from database import SessionLocal
    except Exception:
        return
    db = SessionLocal()
    try:
        disclosures.log_phi_access(str(patient_id), str(user_id), "read " + path[:180], [], db=db)
    except Exception as e:
        db.rollback()
        logger.error("Failed to record PHI disclosure: %s", e)
    finally:
        db.close()


def write_audit_row(entry: dict) -> None:
    """Persist one audit_logs row (models/audit_log.py)."""
    from database import SessionLocal
    from models.audit_log import AuditLog
    db = SessionLocal()
    try:
        db.add(AuditLog(**entry))
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


class HIPAAAuditMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        # Skip non-API and excluded paths
        path = request.url.path
        if not path.startswith("/api") or any(path.startswith(e) for e in EXCLUDE_PATHS):
            return await call_next(request)
        if getattr(request.state, AUDITED_FLAG, False):
            return await call_next(request)
        setattr(request.state, AUDITED_FLAG, True)

        start_time = time.time()
        status_code = 500
        try:
            response = await call_next(request)
            status_code = response.status_code
            return response
        finally:
            try:
                await self._audit(request, path, status_code, time.time() - start_time)
            except Exception as e:  # never break the request
                logger.error("Failed to persist audit log: %s", e)

    async def _audit(self, request: Request, path: str, status_code: int, duration: float) -> None:
        phi_accessed = any(path.startswith(p) for p in phi_prefixes())
        user_id, user_email, user_role = _caller(request)
        method = request.method
        access = "read" if method.upper() in READ_METHODS else "write"
        parts = path.split("/")

        audit_entry = {
            "timestamp": datetime.utcnow().isoformat(),
            "user_id": str(user_id) if user_id is not None else "anonymous",
            "user_email": user_email or "unknown",
            "user_role": str(user_role) if user_role else "unknown",
            "action": method,
            "access": access,
            "resource": path,
            "ip_address": request.client.host if request.client else "unknown",
            "status_code": status_code,
            "duration_ms": round(duration * 1000, 2),
            "phi_accessed": phi_accessed,
        }

        # Log to structured logger (can be sent to SIEM)
        if phi_accessed:
            logger.warning("PHI_ACCESS: %s", json.dumps(audit_entry))
        else:
            logger.info("API_ACCESS: %s", json.dumps(audit_entry))

        row = dict(
            timestamp=datetime.utcnow(),
            user_id=audit_entry["user_id"][:255],
            user_email=str(audit_entry["user_email"])[:255],
            user_role=audit_entry["user_role"][:100],
            action=method[:50],
            resource_type=(parts[2] if len(parts) > 2 and parts[2] else "unknown")[:100],
            resource_id=parts[3][:255] if len(parts) > 3 and parts[3] else None,
            ip_address=str(audit_entry["ip_address"])[:45],
            user_agent=(request.headers.get("user-agent") or "")[:500] or None,
            details=json.dumps({"path": path, "access": access,
                                "duration_ms": audit_entry["duration_ms"]}),
            phi_accessed="yes" if phi_accessed else "no",
            status_code=status_code,
        )
        try:
            await run_in_threadpool(write_audit_row, row)
        except Exception as e:
            logger.error("Failed to persist audit log: %s", e)

        match = PATIENT_READ_PATH.match(path)
        if match and access == "read" and 200 <= status_code < 300 and user_id is not None:
            await run_in_threadpool(_record_disclosure, match.group(1), user_id, path)
