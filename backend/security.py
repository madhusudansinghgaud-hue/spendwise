"""Password hashing and signed session-token helpers.

Uses only the Python standard library so no extra dependency is required.
Passwords are stored as PBKDF2-HMAC-SHA256 hashes with a per-user salt.
Session tokens are compact HMAC-SHA256 signed payloads (JWT-like, not JWT).
"""

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Optional

PBKDF2_ITERATIONS = int(os.getenv("PBKDF2_ITERATIONS", "260000"))
TOKEN_TTL_SECONDS = int(os.getenv("TOKEN_TTL_SECONDS", str(60 * 60 * 24 * 7)))

_DEV_SECRET = "spendwise-development-secret-change-me"
_IS_PRODUCTION = os.getenv("ENVIRONMENT", "").lower() == "production"
# In production, never fall back to the public development secret. A random
# per-process key keeps tokens unforgeable, at the cost of logging everyone out
# when the process restarts.
_EPHEMERAL_SECRET = secrets.token_urlsafe(48) if _IS_PRODUCTION else None
_RUNTIME_SECRET: Optional[str] = None


def set_runtime_secret(value: Optional[str]) -> None:
    """Install a secret loaded at startup (for example from the database)."""
    global _RUNTIME_SECRET
    if value:
        _RUNTIME_SECRET = value


def _secret() -> bytes:
    configured = (os.getenv("SECRET_KEY") or os.getenv("JWT_SECRET") or "").strip()
    if configured:
        return configured.encode("utf-8")
    if _RUNTIME_SECRET:
        return _RUNTIME_SECRET.encode("utf-8")
    if _EPHEMERAL_SECRET:
        return _EPHEMERAL_SECRET.encode("utf-8")
    return _DEV_SECRET.encode("utf-8")


def using_default_secret() -> bool:
    configured = (os.getenv("SECRET_KEY") or os.getenv("JWT_SECRET") or "").strip()
    return not configured


def _b64encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64decode(value: str) -> bytes:
    padding = "=" * (-len(value) % 4)
    return base64.urlsafe_b64decode(value + padding)


def hash_password(password: str) -> str:
    """Return a salted PBKDF2 hash in ``pbkdf2_sha256$iterations$salt$hash`` form."""
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ITERATIONS)
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${_b64encode(salt)}${_b64encode(digest)}"


def verify_password(password: str, stored: Optional[str]) -> bool:
    """Constant-time verification of a password against a stored hash."""
    if not stored:
        return False
    try:
        algorithm, iterations, salt_b64, hash_b64 = stored.split("$")
        if algorithm != "pbkdf2_sha256":
            return False
        salt = _b64decode(salt_b64)
        expected = _b64decode(hash_b64)
        digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, int(iterations))
        return hmac.compare_digest(digest, expected)
    except (ValueError, TypeError):
        return False


def _sign(body: str) -> str:
    return hmac.new(_secret(), body.encode("ascii"), hashlib.sha256).hexdigest()


def create_access_token(user_id: int, username: str, ttl_seconds: Optional[int] = None) -> str:
    """Create a signed, expiring bearer token for a user."""
    issued_at = int(time.time())
    payload = {
        "sub": int(user_id),
        "uname": username,
        "iat": issued_at,
        "exp": issued_at + int(ttl_seconds or TOKEN_TTL_SECONDS),
    }
    body = _b64encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    return f"{body}.{_sign(body)}"


def decode_token(token: str) -> Optional[dict]:
    """Validate a bearer token and return its payload, or ``None`` if invalid."""
    try:
        body, signature = token.split(".")
        if not hmac.compare_digest(_sign(body), signature):
            return None
        payload = json.loads(_b64decode(body).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        if not payload.get("sub"):
            return None
        return payload
    except (ValueError, TypeError, json.JSONDecodeError):
        return None
