import json
from urllib.parse import quote

import bcrypt
from fastapi import APIRouter, Request, Response, HTTPException
from fastapi.responses import RedirectResponse
from pydantic import BaseModel

from app.config import (
    SESSION_COOKIE, ADMIN_COOKIE, GOOGLE_OAUTH_COOKIE, GOOGLE_VERIFIED_COOKIE,
    ENABLE_DEV_LOGIN, FRONTEND_URL, ENVIRONMENT, COOKIE_SECURE,
)
from app.security import sign_value, unsign_value
from app.db import get_pool
from app.deps import get_current_session, get_current_admin
from app.auth import google as google_auth

router = APIRouter()

VALID_ROLES = ["student", "staff", "faculty", "researcher"]

if ENABLE_DEV_LOGIN and ENVIRONMENT == "production":
    print(
        "[auth] WARNING: ENABLE_DEV_LOGIN is on in production — the role-picker dev login "
        "bypasses Google SSO entirely. Set ENABLE_DEV_LOGIN=false once Google login is configured."
    )

SESSION_MAX_AGE = 30 * 24 * 60 * 60  # 30 days, mirrors sessions.expires_at
SHORT_MAX_AGE = 10 * 60  # 10 minutes — long enough to complete the OAuth round trip
ADMIN_MAX_AGE = 12 * 60 * 60


def _set_cookie(response: Response, name: str, value: str, max_age: int, samesite: str = "lax"):
    response.set_cookie(
        key=name, value=sign_value(value), max_age=max_age, httponly=True,
        samesite=samesite, secure=COOKIE_SECURE, path="/",
    )


async def _create_session(role_group: str, lang_pref: str, response: Response) -> dict:
    pool = get_pool()
    row = await pool.fetchrow(
        "INSERT INTO sessions (role_group, lang_pref) VALUES ($1, $2) RETURNING id, role_group, lang_pref",
        role_group, lang_pref,
    )
    _set_cookie(response, SESSION_COOKIE, str(row["id"]), SESSION_MAX_AGE)
    return dict(row)


class DevLoginBody(BaseModel):
    role_group: str
    lang_pref: str | None = "es"


class GoogleCompleteBody(BaseModel):
    role_group: str
    lang_pref: str | None = "es"


class AdminLoginBody(BaseModel):
    email: str
    password: str


@router.get("/config")
async def auth_config():
    """Public, unauthenticated: tells the frontend which login methods to
    offer, without leaking any secrets."""
    return {
        "google_enabled": google_auth.google_login_enabled(),
        "hosted_domain": google_auth.hosted_domain(),
        "dev_login_enabled": ENABLE_DEV_LOGIN,
        "directory_role_lookup_enabled": google_auth.directory_lookup_enabled(),
    }


# ─────────────────────────────────────────
# Google Workspace SSO
# ─────────────────────────────────────────

@router.get("/google/start")
async def google_start():
    if not google_auth.google_login_enabled():
        raise HTTPException(status_code=503, detail={"error": "google_login_not_configured"})

    state = google_auth.generate_state()
    code_verifier, code_challenge = google_auth.generate_pkce()
    url = google_auth.build_auth_url(state, code_challenge)

    response = RedirectResponse(url=url, status_code=302)
    _set_cookie(response, GOOGLE_OAUTH_COOKIE, json.dumps({"state": state, "codeVerifier": code_verifier}), SHORT_MAX_AGE)
    return response


@router.get("/google/callback")
async def google_callback(request: Request, code: str | None = None, state: str | None = None, error: str | None = None):
    def fail(reason: str) -> RedirectResponse:
        return RedirectResponse(url=f"{FRONTEND_URL}#/login?error={quote(reason)}", status_code=302)

    if not google_auth.google_login_enabled():
        return fail("google_login_not_configured")
    if error:
        return fail("google_denied")

    raw = request.cookies.get(GOOGLE_OAUTH_COOKIE)
    unsigned = unsign_value(raw)
    if not unsigned:
        return fail("expired_or_missing_state")

    try:
        stored = json.loads(unsigned)
    except json.JSONDecodeError:
        return fail("state_mismatch")

    expected_state = stored.get("state")
    code_verifier = stored.get("codeVerifier")
    if not code or not state or state != expected_state:
        return fail("state_mismatch")

    try:
        result = await google_auth.verify_google_login(code, code_verifier)
    except google_auth.GoogleLoginError as err:
        if str(err).startswith("account_not_in_domain"):
            resp = fail("not_a_deusto_account")
        else:
            print(f"[auth] google callback failed: {err}")
            resp = fail("google_login_failed")
        resp.delete_cookie(GOOGLE_OAUTH_COOKIE, path="/")
        return resp
    except Exception as err:
        print(f"[auth] google callback failed: {err}")
        resp = fail("google_login_failed")
        resp.delete_cookie(GOOGLE_OAUTH_COOKIE, path="/")
        return resp

    # result["email"] is used, at most, for the optional Directory role
    # lookup immediately below. It must never be persisted or logged.
    role = None
    if google_auth.directory_lookup_enabled():
        role = await google_auth.derive_role_from_directory(result["email"])

    if role and role in VALID_ROLES:
        # Fully automatic sign-in: role was derived from the Workspace Org
        # Unit, so we can create the anonymous session immediately.
        lang = "en" if request.query_params.get("lang") == "en" else "es"
        response = RedirectResponse(url=f"{FRONTEND_URL}#/", status_code=302)
        response.delete_cookie(GOOGLE_OAUTH_COOKIE, path="/")
        await _create_session(role, lang, response)
        return response

    # No automatic role available — mark this browser as domain-verified and
    # send it to the role self-selection screen (same UI as dev-login). The
    # verified cookie carries no identity, just a short-lived boolean.
    response = RedirectResponse(url=f"{FRONTEND_URL}#/login?google=1", status_code=302)
    response.delete_cookie(GOOGLE_OAUTH_COOKIE, path="/")
    _set_cookie(response, GOOGLE_VERIFIED_COOKIE, "1", SHORT_MAX_AGE)
    return response


@router.post("/google/complete")
async def google_complete(body: GoogleCompleteBody, request: Request, response: Response):
    verified = unsign_value(request.cookies.get(GOOGLE_VERIFIED_COOKIE))
    if not verified:
        raise HTTPException(status_code=401, detail={"error": "google_verification_required"})
    if body.role_group not in VALID_ROLES:
        raise HTTPException(status_code=400, detail={"error": "invalid_role_group", "allowed": VALID_ROLES})

    lang = body.lang_pref if body.lang_pref in ("es", "en") else "es"
    session = await _create_session(body.role_group, lang, response)
    response.delete_cookie(GOOGLE_VERIFIED_COOKIE, path="/")
    return {"session_active": True, "role_group": session["role_group"], "lang_pref": session["lang_pref"]}


# ─────────────────────────────────────────
# Dev login — role picker with no identity check at all. Disable in any
# real deployment with ENABLE_DEV_LOGIN=false.
# ─────────────────────────────────────────

@router.post("/dev-login")
async def dev_login(body: DevLoginBody, response: Response):
    if not ENABLE_DEV_LOGIN:
        raise HTTPException(status_code=403, detail={"error": "dev_login_disabled", "message": "Use Google login instead."})
    if body.role_group not in VALID_ROLES:
        raise HTTPException(status_code=400, detail={"error": "invalid_role_group", "allowed": VALID_ROLES})

    lang = body.lang_pref if body.lang_pref in ("es", "en") else "es"
    session = await _create_session(body.role_group, lang, response)
    return {"session_active": True, "role_group": session["role_group"], "lang_pref": session["lang_pref"]}


@router.post("/logout")
async def logout(request: Request, response: Response):
    session_id = unsign_value(request.cookies.get(SESSION_COOKIE))
    if session_id:
        await get_pool().execute("DELETE FROM sessions WHERE id = $1", session_id)
    response.delete_cookie(SESSION_COOKIE, path="/")
    return {"session_active": False}


@router.get("/me")
async def me(request: Request):
    session = await get_current_session(request)
    if session is None:
        return {"authenticated": False}
    return {"authenticated": True, "role_group": session["role_group"], "lang_pref": session["lang_pref"]}


# --- Admin auth (separate, identified staff — see database-schema.sql admins table) ---

@router.post("/admin/login")
async def admin_login(body: AdminLoginBody, response: Response):
    pool = get_pool()
    row = await pool.fetchrow("SELECT * FROM admins WHERE email = $1 AND is_active = TRUE", body.email)
    if row is None or not bcrypt.checkpw(body.password.encode(), row["password_hash"].encode()):
        raise HTTPException(status_code=401, detail={"error": "invalid_credentials"})

    await pool.execute("UPDATE admins SET last_login_at = NOW() WHERE id = $1", row["id"])
    _set_cookie(response, ADMIN_COOKIE, str(row["id"]), ADMIN_MAX_AGE)
    return {
        "admin_active": True,
        "display_name": row["display_name"],
        "team": row["team"],
        "role": row["role"],
    }


@router.post("/admin/logout")
async def admin_logout(response: Response):
    response.delete_cookie(ADMIN_COOKIE, path="/")
    return {"admin_active": False}


@router.get("/admin/me")
async def admin_me(request: Request):
    admin = await get_current_admin(request)
    if admin is None:
        return {"authenticated": False}
    return {"authenticated": True, "display_name": admin["display_name"], "team": admin["team"], "role": admin["role"]}
