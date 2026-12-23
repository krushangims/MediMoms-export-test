"""Files: upload, list, download, delete. Stored in this app's database, with a size cap."""
import hashlib
import io
import re
import zipfile
from typing import Optional
from urllib.parse import quote

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import Response
from sqlalchemy import func
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models.files import FileEvent, StoredFile

router = APIRouter(tags=["Files"])

CUSTOMER_ROLES = ["patients"]
READ_ONLY_ROLES = []
CARE_ROLES = ["admin", "clinician", "doctor", "nurse"]          # the brief's roles that reach health records
ALLOWED = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "application/pdf": "pdf"}                # mime -> extension: nothing else is kept
MAX_BYTES = 4194304            # one file: 413 above it
MAX_PER_PERSON = 209715200  # all of one person's files: 413 above it


def _norm(r) -> str:
    return str(r or "").strip().lower().replace("-", "_").replace(" ", "_").rstrip("s")


def _get(u, k):
    return u.get(k) if isinstance(u, dict) else getattr(u, k, None)


def _uid(u) -> str:
    return str(_get(u, "id") or "")


def _name(u) -> str:
    return str(_get(u, "full_name") or " ".join(x for x in (_get(u, "first_name"), _get(u, "last_name")) if x)
               or _get(u, "email") or "")


def is_customer(u) -> bool:
    return bool(CUSTOMER_ROLES) and _norm(_get(u, "role")) in {_norm(r) for r in CUSTOMER_ROLES}


def is_care(u) -> bool:
    return not is_customer(u) and _norm(_get(u, "role")) in {_norm(r) for r in CARE_ROLES}


def is_read_only(u) -> bool:
    return bool(READ_ONLY_ROLES) and _norm(_get(u, "role")) in {_norm(r) for r in READ_ONLY_ROLES}


def _people(db):
    try:
        from models.user import User
    except Exception:
        return {}
    return {str(x.id): x for x in db.query(User).all() if is_customer(x)}


def sniff(data: bytes) -> Optional[str]:
    """The type from the file's own first bytes. A name or a header can say anything."""
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    if data[:5] == b"%PDF-":
        return "application/pdf"
    if data[128:132] == b"DICM":
        return "application/dicom"
    if data[:4] == b"PK\x03\x04":
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                return ("application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        if "word/document.xml" in z.namelist() else None)
        except zipfile.BadZipFile:
            return None
    if b"\x00" not in data:
        try:
            text = data.decode("utf-8")
        except UnicodeDecodeError:
            return None
        if re.search(r"<\s*(html|script|svg)\b", text, re.I):
            return None       # markup is not a text document here
        first = text.splitlines()[0] if text.strip() else ""
        return "text/csv" if ("," in first and "text/csv" in ALLOWED) else "text/plain"
    return None


def _safe_name(name: str, ext: str) -> str:
    """No path, no control characters; the extension says what the bytes are."""
    base = re.sub(r"[\x00-\x1f\x7f]", "", re.split(r"[\\\\/]", str(name or ""))[-1]).strip()[:180] or "file"
    return base if base.lower().endswith("." + ext) else base.rsplit(".", 1)[0] + "." + ext


def _event(db, f_id: int, action: str, u) -> None:
    db.add(FileEvent(file_id=f_id, action=action, actor_id=_uid(u), actor_name=_name(u)[:200]))


def can_read(f: StoredFile, u) -> bool:
    return _uid(u) in (f.owner_id, f.uploaded_by) or (is_care(u) and bool(f.owner_is_customer))


def can_delete(f: StoredFile, u) -> bool:
    return _uid(u) in (f.owner_id, f.uploaded_by) and not is_read_only(u)


def readable(db, fid: int, u) -> StoredFile:
    """The file, if this person may open it. Used by the document reader too."""
    f = db.query(StoredFile).filter(StoredFile.id == fid).first()
    if f is None:
        raise HTTPException(status_code=404, detail="No such file")
    if not can_read(f, u):
        raise HTTPException(status_code=403, detail="This file is not yours")
    return f


def _out(f: StoredFile, u) -> dict:
    return {"id": f.id, "name": f.name, "mime": f.mime, "size": f.size, "sha256": f.sha256, "owner_id": f.owner_id,
            "record_type": f.record_type, "record_id": f.record_id, "uploaded_by_name": f.uploaded_by_name,
            "created_at": (f.created_at.isoformat() + "Z") if f.created_at else None, "can_delete": can_delete(f, u)}


@router.get("/config")
def config(db: Session = Depends(get_db), u=Depends(get_current_user)):
    """What the screen says about limits, and whose files this person may pick."""
    people = _people(db) if is_care(u) else {}
    return {"max_bytes": MAX_BYTES, "types": sorted(ALLOWED), "can_upload": not is_read_only(u),
            "people": sorted(({"id": k, "name": _name(p) or k} for k, p in people.items()), key=lambda x: x["name"])}


@router.post("", status_code=201)
async def upload(file: UploadFile = File(...), person_id: str = Form("", max_length=64),
                 record_type: str = Form("", max_length=64), record_id: str = Form("", max_length=64),
                 db: Session = Depends(get_db), u=Depends(get_current_user)):
    if is_read_only(u):
        raise HTTPException(status_code=403, detail="Read-only access")
    owner, for_customer = _uid(u), is_customer(u)
    if person_id and person_id != owner:
        if not is_care(u):
            raise HTTPException(status_code=403, detail="You can only add your own files")
        if person_id not in _people(db):
            raise HTTPException(status_code=422, detail="Choose whose file this is")
        owner, for_customer = person_id, True
    data = await file.read(MAX_BYTES + 1)      # never holds more than the cap and one byte
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="This file is over the size limit")
    if not data:
        raise HTTPException(status_code=422, detail="This file is empty")
    mime = sniff(data)
    if mime not in ALLOWED:
        raise HTTPException(status_code=415, detail="This type of file is not accepted")
    used = db.query(func.coalesce(func.sum(StoredFile.size), 0)).filter(StoredFile.owner_id == owner).scalar() or 0
    if int(used) + len(data) > MAX_PER_PERSON:
        raise HTTPException(status_code=413, detail="This person's storage is full")
    f = StoredFile(owner_id=owner, owner_is_customer=for_customer, record_type=record_type, record_id=record_id,
                   name=_safe_name(file.filename, ALLOWED[mime]), mime=mime, size=len(data),
                   sha256=hashlib.sha256(data).hexdigest(), data=data, uploaded_by=_uid(u),
                   uploaded_by_name=_name(u)[:200])
    db.add(f)
    db.flush()
    _event(db, f.id, "upload", u)
    db.commit()
    return _out(f, u)


@router.get("")
def list_files(person_id: str = Query("", max_length=64), record_type: str = Query("", max_length=64),
               record_id: str = Query("", max_length=64), limit: int = Query(24, ge=1, le=100),
               offset: int = Query(0, ge=0), db: Session = Depends(get_db), u=Depends(get_current_user)):
    q = db.query(StoredFile)
    if person_id and person_id != _uid(u):
        if not is_care(u):
            raise HTTPException(status_code=403, detail="These files are not yours")
        q = q.filter(StoredFile.owner_id == person_id, StoredFile.owner_is_customer.is_(True))
    else:
        q = q.filter((StoredFile.owner_id == _uid(u)) | (StoredFile.uploaded_by == _uid(u)))
    if record_type:
        q = q.filter(StoredFile.record_type == record_type)
    if record_id:
        q = q.filter(StoredFile.record_id == record_id)
    total = q.count()
    rows = q.order_by(StoredFile.id.desc()).offset(offset).limit(limit).all()
    return {"total": total, "items": [_out(f, u) for f in rows]}


@router.get("/{fid}/download")
def download(fid: int, db: Session = Depends(get_db), u=Depends(get_current_user)):
    f = readable(db, fid, u)
    _event(db, f.id, "download", u)
    db.commit()
    return Response(content=f.data, media_type=f.mime, headers={
        "Content-Disposition": "attachment; filename*=UTF-8''" + quote(f.name),
        "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store"})


@router.get("/{fid}/events")
def events(fid: int, db: Session = Depends(get_db), u=Depends(get_current_user)):
    f = readable(db, fid, u)
    rows = db.query(FileEvent).filter(FileEvent.file_id == f.id).order_by(FileEvent.id.desc()).limit(100).all()
    return [{"action": e.action, "actor_name": e.actor_name, "at": (e.at.isoformat() + "Z") if e.at else None} for e in rows]


@router.delete("/{fid}")
def delete(fid: int, db: Session = Depends(get_db), u=Depends(get_current_user)):
    f = readable(db, fid, u)
    if not can_delete(f, u):
        raise HTTPException(status_code=403, detail="Only the owner can delete this file")
    _event(db, f.id, "delete", u)
    try:      # a draft reading of the file goes with it; a confirmed record does not
        from models.docread import DocumentDraft
        db.query(DocumentDraft).filter(DocumentDraft.file_id == f.id).delete()
    except ImportError:
        pass
    db.delete(f)
    db.commit()
    return {"deleted": fid}
