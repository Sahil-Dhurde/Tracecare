from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import time
from typing import Any, Dict, List, Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .config import settings

PBKDF2_ITERATIONS = 100_000
MAX_FAILED_ATTEMPTS = 5
LOCKOUT_DURATION_SEC = 60

bearer_scheme = HTTPBearer(auto_error=False)


# ── Salted PBKDF2-SHA256 Password Hashing (stdlib only) ──────────────────────
def generate_salt(num_bytes: int = 16) -> str:
    return secrets.token_hex(num_bytes)


def hash_password(password: str, salt: str) -> str:
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        PBKDF2_ITERATIONS,
    )
    return digest.hex()


def verify_password(password: str, salt: str, stored_hash: str) -> bool:
    computed = hash_password(password, salt)
    return hmac.compare_digest(computed, stored_hash)


def generate_otp_code() -> str:
    return f"{secrets.randbelow(900_000) + 100_000}"


# ── Compact HS256 JWT (stdlib only — zero C dependencies) ────────────────────
def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    pad = "=" * ((4 - len(data) % 4) % 4)
    return base64.urlsafe_b64decode(data + pad)


def create_access_token(payload: Dict[str, Any], ttl_minutes: Optional[int] = None) -> str:
    now = int(time.time())
    exp = now + (ttl_minutes or settings.TOKEN_TTL_MIN) * 60
    header = {"alg": "HS256", "typ": "JWT"}
    body = {**payload, "iat": now, "exp": exp}
    h_b64 = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    b_b64 = _b64url_encode(json.dumps(body, separators=(",", ":")).encode("utf-8"))
    sig = hmac.new(
        settings.JWT_SECRET.encode("utf-8"),
        f"{h_b64}.{b_b64}".encode("ascii"),
        hashlib.sha256,
    ).digest()
    return f"{h_b64}.{b_b64}.{_b64url_encode(sig)}"


def decode_access_token(token: str) -> Dict[str, Any]:
    parts = token.split(".")
    if len(parts) != 3:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token format")
    h_b64, b_b64, s_b64 = parts
    expected = hmac.new(
        settings.JWT_SECRET.encode("utf-8"),
        f"{h_b64}.{b_b64}".encode("ascii"),
        hashlib.sha256,
    ).digest()
    if not hmac.compare_digest(_b64url_encode(expected), s_b64):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token signature")
    payload = json.loads(_b64url_decode(b_b64).decode("utf-8"))
    if int(payload.get("exp", 0)) < int(time.time()):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token expired")
    return payload


def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> Optional[Dict[str, Any]]:
    if not credentials:
        return None
    try:
        return decode_access_token(credentials.credentials)
    except HTTPException:
        return None


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> Dict[str, Any]:
    if not credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
    return decode_access_token(credentials.credentials)


def require_roles(allowed_roles: List[str]):
    def checker(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
        if user.get("role") not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{user.get('role')}' is not authorized for this resource",
            )
        return user

    return checker


# ── PII Masking Helpers ──────────────────────────────────────────────────────
def mask_phone(phone: str, enabled: bool = True) -> str:
    if not enabled or not phone:
        return phone
    digits = re.sub(r"\D", "", phone)
    if len(digits) < 4:
        return "••••"
    return f"••••••{digits[-4:]}"


def mask_email(email: str, enabled: bool = True) -> str:
    if not enabled or "@" not in email:
        return email
    local, domain = email.split("@", 1)
    prefix = local[:2] if len(local) >= 2 else local[:1]
    return f"{prefix}••••@{domain}"
