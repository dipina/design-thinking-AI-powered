"""Google Workspace SSO for Deusto Voice.

Deusto accounts are hosted in Google Workspace ("Google Apps"), so this
replaces/augments the SAML flow described in technical-spec.md §6 with
Google's OAuth 2.0 / OpenID Connect Authorization Code flow (+ PKCE).

The privacy guarantee from the original spec is preserved exactly: Google is
used ONLY to prove "this person owns a @<hosted domain> Google Workspace
account" — email, name, and Google's subject ID are read from the verified
ID token for that one check and are never written to the database or logs.
What ends up in `sessions` is identical to the dev-login path: a role_group
and a lang_pref, nothing identifying.

Google Workspace does not expose "is this user a student/faculty/staff" via
a normal OIDC scope (unlike a SAML assertion configured with a role
attribute). Two options are supported:
  1. Default: after domain verification, the person self-selects their role
     (same UI as dev-login) — see /api/auth/google/complete.
  2. Optional: if GOOGLE_ADMIN_IMPERSONATE_EMAIL + GOOGLE_ADMIN_SA_KEY_JSON
     are configured, derive_role_from_directory() looks up the user's Org
     Unit via the Admin SDK Directory API (domain-wide delegation) and maps
     it to a role_group automatically — the email is used for that single
     lookup and then discarded, same as everywhere else.
"""
import base64
import hashlib
import json
import re
import secrets
from urllib.parse import urlencode

import httpx
from starlette.concurrency import run_in_threadpool

from app.config import (
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI,
    GOOGLE_HOSTED_DOMAIN,
    GOOGLE_ADMIN_IMPERSONATE_EMAIL,
    GOOGLE_ADMIN_SA_KEY_JSON,
)

AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token"


def google_login_enabled() -> bool:
    return bool(GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET and GOOGLE_REDIRECT_URI)


def hosted_domain() -> str:
    return GOOGLE_HOSTED_DOMAIN


def generate_pkce() -> tuple[str, str]:
    """PKCE: verifier/challenge pair so the auth code can't be replayed by
    anything that only sees the redirect URL (browser history, referrer
    headers, proxy logs)."""
    code_verifier = base64.urlsafe_b64encode(secrets.token_bytes(32)).decode().rstrip("=")
    digest = hashlib.sha256(code_verifier.encode()).digest()
    code_challenge = base64.urlsafe_b64encode(digest).decode().rstrip("=")
    return code_verifier, code_challenge


def generate_state() -> str:
    return secrets.token_hex(16)


def build_auth_url(state: str, code_challenge: str) -> str:
    params = {
        "client_id": GOOGLE_CLIENT_ID,
        "redirect_uri": GOOGLE_REDIRECT_URI,
        "response_type": "code",
        "scope": "openid email profile",
        "state": state,
        "code_challenge": code_challenge,
        "code_challenge_method": "S256",
        # Pre-filters Google's account chooser to the Deusto Workspace. UX
        # nicety only — the security check is the server-side `hd` /
        # `email_verified` verification below, never trust the client for this.
        "hd": GOOGLE_HOSTED_DOMAIN,
        "prompt": "select_account",
        "access_type": "online",
    }
    return f"{AUTH_ENDPOINT}?{urlencode(params)}"


class GoogleLoginError(Exception):
    pass


def _verify_id_token_sync(id_token_str: str) -> dict:
    # google-auth handles JWKS fetching/caching, signature, issuer, audience,
    # and expiry verification.
    from google.oauth2 import id_token as google_id_token
    from google.auth.transport import requests as google_requests

    request = google_requests.Request()
    return google_id_token.verify_oauth2_token(id_token_str, request, audience=GOOGLE_CLIENT_ID)


async def verify_google_login(code: str, code_verifier: str) -> dict:
    """Exchanges the authorization code, verifies the ID token's signature,
    issuer, audience and expiry, and enforces that the account belongs to
    Deusto's Google Workspace domain.

    Returns only the minimal, transient fields needed by the caller —
    nothing here should ever be persisted.
    """
    async with httpx.AsyncClient(timeout=15.0) as client:
        res = await client.post(
            TOKEN_ENDPOINT,
            data={
                "code": code,
                "client_id": GOOGLE_CLIENT_ID,
                "client_secret": GOOGLE_CLIENT_SECRET,
                "redirect_uri": GOOGLE_REDIRECT_URI,
                "grant_type": "authorization_code",
                "code_verifier": code_verifier,
            },
        )
        if res.status_code >= 400:
            raise GoogleLoginError(f"token exchange failed: {res.status_code} {res.text}")
        tokens = res.json()

    id_token_str = tokens.get("id_token")
    if not id_token_str:
        raise GoogleLoginError("Google did not return an ID token")

    payload = await run_in_threadpool(_verify_id_token_sync, id_token_str)

    if not payload:
        raise GoogleLoginError("Could not verify Google ID token")
    if not payload.get("email_verified"):
        raise GoogleLoginError("Google account email is not verified")

    # hd = "hosted domain" claim, present for Google Workspace accounts.
    # This is the real security boundary: only accept accounts whose
    # Workspace domain matches Deusto's.
    if payload.get("hd") != GOOGLE_HOSTED_DOMAIN:
        raise GoogleLoginError(f"account_not_in_domain:{GOOGLE_HOSTED_DOMAIN}")

    return {
        "verified": True,
        "hosted_domain": payload.get("hd"),
        # Kept only transiently in memory for this request (e.g. to attempt
        # an optional Directory API role lookup) — the caller must not
        # persist or log this.
        "email": payload.get("email"),
    }


# --- Optional: automatic role lookup via Admin SDK Directory API ---

def directory_lookup_enabled() -> bool:
    return bool(GOOGLE_ADMIN_IMPERSONATE_EMAIL and GOOGLE_ADMIN_SA_KEY_JSON)


_OU_ROLE_MAP = [
    (re.compile(r"student|alumno|alumnado", re.IGNORECASE), "student"),
    (re.compile(r"faculty|docente|profesorado", re.IGNORECASE), "faculty"),
    (re.compile(r"research|investigaci", re.IGNORECASE), "researcher"),
    (re.compile(r"staff|pas|administraci", re.IGNORECASE), "staff"),
]


def _derive_role_from_directory_sync(email: str) -> str | None:
    try:
        from google.oauth2 import service_account
        from googleapiclient.discovery import build
    except ImportError:
        print("[google] Directory API role lookup requires the optional 'google-api-python-client' "
              "package — add it to requirements.txt to enable this feature. Falling back to self-selection.")
        return None

    try:
        key = json.loads(GOOGLE_ADMIN_SA_KEY_JSON)
        credentials = service_account.Credentials.from_service_account_info(
            key,
            scopes=["https://www.googleapis.com/auth/admin.directory.user.readonly"],
            subject=GOOGLE_ADMIN_IMPERSONATE_EMAIL,
        )
        service = build("admin", "directory_v1", credentials=credentials)
        user = service.users().get(userKey=email, projection="basic").execute()
        ou = user.get("orgUnitPath", "")
        for pattern, role in _OU_ROLE_MAP:
            if pattern.search(ou):
                return role
        return None
    except Exception as err:
        print(f"[google] directory role lookup failed, falling back to self-selection: {err}")
        return None


async def derive_role_from_directory(email: str) -> str | None:
    if not directory_lookup_enabled():
        return None
    return await run_in_threadpool(_derive_role_from_directory_sync, email)
