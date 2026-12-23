# utils/csrf.py
import secrets
from fastapi import Request, HTTPException, status
from starlette.responses import Response

CSRF_COOKIE_NAME = "csrftoken"

# Generate a CSRF token

def generate_csrf_token() -> str:
    return secrets.token_urlsafe(32)

def set_csrf_cookie(response: Response, token: str):
    response.set_cookie(
        CSRF_COOKIE_NAME,
        token,
        httponly=False,
        secure=True,
        samesite="strict",
        max_age=60 * 60 * 2,
    )

def validate_csrf(request: Request):
    cookie_token = request.cookies.get(CSRF_COOKIE_NAME)
    header_token = request.headers.get("x-csrf-token")
    if not cookie_token or not header_token or cookie_token != header_token:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid CSRF token.")
