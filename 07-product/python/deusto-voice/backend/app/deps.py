from fastapi import Request, HTTPException

from app.config import SESSION_COOKIE, ADMIN_COOKIE
from app.security import unsign_value
from app.db import get_pool


async def get_current_session(request: Request):
    """Resolves the anonymous session (role_group + lang_pref only, never PII)
    from the signed session cookie, or returns None if absent/expired."""
    raw = request.cookies.get(SESSION_COOKIE)
    session_id = unsign_value(raw)
    if not session_id:
        return None

    pool = get_pool()
    row = await pool.fetchrow(
        "SELECT * FROM sessions WHERE id = $1 AND expires_at > NOW()", session_id
    )
    if row is None:
        return None

    # Fire-and-forget last_active_at bump (best-effort, don't block the request).
    async def _bump():
        try:
            await pool.execute("UPDATE sessions SET last_active_at = NOW() WHERE id = $1", session_id)
        except Exception:
            pass

    import asyncio
    asyncio.create_task(_bump())

    return dict(row)


async def require_session(request: Request):
    session = await get_current_session(request)
    if session is None:
        raise HTTPException(
            status_code=401,
            detail={"error": "no_active_session", "message": "Log in first (POST /api/auth/dev-login)."},
        )
    return session


async def get_current_admin(request: Request):
    raw = request.cookies.get(ADMIN_COOKIE)
    admin_id = unsign_value(raw)
    if not admin_id:
        return None

    pool = get_pool()
    row = await pool.fetchrow("SELECT * FROM admins WHERE id = $1 AND is_active = TRUE", admin_id)
    if row is None:
        return None
    return dict(row)


async def require_admin(request: Request):
    admin = await get_current_admin(request)
    if admin is None:
        raise HTTPException(status_code=401, detail={"error": "no_admin_session", "message": "Admin login required."})
    return admin
