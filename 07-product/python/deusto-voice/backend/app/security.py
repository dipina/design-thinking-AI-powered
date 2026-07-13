"""Minimal signed-cookie implementation.

The original Node build used cookie-parser's built-in signed cookies
(`res.cookie(name, value, { signed: true })`). FastAPI/Starlette has no
built-in equivalent, so this reproduces the same idea with plain HMAC-SHA256:
`value.signature`, verified with constant-time comparison. Sessions are
short-lived and ephemeral, so there's no need for cross-implementation
cookie compatibility with the previous Node backend.
"""
import base64
import hashlib
import hmac

from app.config import SESSION_SECRET


def _sign(value: str) -> str:
    mac = hmac.new(SESSION_SECRET.encode(), value.encode(), hashlib.sha256).digest()
    return base64.urlsafe_b64encode(mac).decode().rstrip("=")


def sign_value(value: str) -> str:
    return f"{value}.{_sign(value)}"


def unsign_value(signed: str | None) -> str | None:
    if not signed or "." not in signed:
        return None
    value, _, sig = signed.rpartition(".")
    if not value:
        return None
    expected = _sign(value)
    if hmac.compare_digest(sig, expected):
        return value
    return None
