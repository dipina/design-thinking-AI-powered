import { Router } from "express";
import bcrypt from "bcryptjs";
import { pool } from "../db.js";
import { SESSION_COOKIE, ADMIN_COOKIE, GOOGLE_OAUTH_COOKIE, GOOGLE_VERIFIED_COOKIE } from "../middleware/auth.js";
import {
  googleLoginEnabled,
  hostedDomain,
  generatePkce,
  generateState,
  buildAuthUrl,
  verifyGoogleLogin,
  deriveRoleFromDirectory,
  directoryLookupEnabled,
} from "../auth/google.js";

const router = Router();

const DEV_LOGIN_ENABLED = process.env.ENABLE_DEV_LOGIN !== "false";
const FRONTEND_URL = process.env.FRONTEND_URL || "/";
const VALID_ROLES = ["student", "staff", "faculty", "researcher"];

if (DEV_LOGIN_ENABLED && process.env.NODE_ENV === "production") {
  console.warn(
    "[auth] WARNING: ENABLE_DEV_LOGIN is on in production — the role-picker dev login " +
    "bypasses Google SSO entirely. Set ENABLE_DEV_LOGIN=false once Google login is configured."
  );
}

const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: "lax", // "lax" (not "strict") is required so the cookie survives the redirect back from Google
  signed: true,
  secure: process.env.NODE_ENV === "production" && process.env.FORCE_INSECURE_COOKIES !== "true",
  maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days, mirrors sessions.expires_at
};

const SHORT_COOKIE_OPTS = {
  httpOnly: true,
  sameSite: "lax",
  signed: true,
  secure: process.env.NODE_ENV === "production" && process.env.FORCE_INSECURE_COOKIES !== "true",
  maxAge: 10 * 60 * 1000, // 10 minutes — just long enough to complete the OAuth round trip
};

async function createSession(role_group, lang_pref, res) {
  const { rows } = await pool.query(
    `INSERT INTO sessions (role_group, lang_pref) VALUES ($1, $2) RETURNING id, role_group, lang_pref`,
    [role_group, lang_pref]
  );
  const session = rows[0];
  res.cookie(SESSION_COOKIE, session.id, COOKIE_OPTS);
  return session;
}

// Public, unauthenticated: tells the frontend which login methods to offer,
// without leaking any secrets.
router.get("/config", (req, res) => {
  res.json({
    google_enabled: googleLoginEnabled(),
    hosted_domain: hostedDomain(),
    dev_login_enabled: DEV_LOGIN_ENABLED,
    directory_role_lookup_enabled: directoryLookupEnabled(),
  });
});

// ─────────────────────────────────────────
// Google Workspace SSO (Deusto accounts live in Google Apps)
// Replaces technical-spec.md §6's SAML flow with Google's OAuth 2.0 / OIDC
// Authorization Code flow + PKCE. See src/auth/google.js for the full
// rationale and the privacy guarantee (email/name are verified, never
// stored).
// ─────────────────────────────────────────

router.get("/google/start", (req, res) => {
  if (!googleLoginEnabled()) {
    return res.status(503).json({ error: "google_login_not_configured" });
  }
  const state = generateState();
  const { codeVerifier, codeChallenge } = generatePkce();

  res.cookie(GOOGLE_OAUTH_COOKIE, JSON.stringify({ state, codeVerifier }), SHORT_COOKIE_OPTS);
  const url = buildAuthUrl({ state, codeChallenge });
  res.redirect(url);
});

router.get("/google/callback", async (req, res) => {
  const fail = (reason) => res.redirect(`${FRONTEND_URL}#/login?error=${encodeURIComponent(reason)}`);

  try {
    if (!googleLoginEnabled()) return fail("google_login_not_configured");

    const { code, state, error: googleError } = req.query;
    if (googleError) return fail("google_denied");

    const raw = req.signedCookies?.[GOOGLE_OAUTH_COOKIE];
    if (!raw) return fail("expired_or_missing_state");
    res.clearCookie(GOOGLE_OAUTH_COOKIE);

    const { state: expectedState, codeVerifier } = JSON.parse(raw);
    if (!code || !state || state !== expectedState) return fail("state_mismatch");

    const result = await verifyGoogleLogin({ code, codeVerifier });
    // `result.email` is used, at most, for the optional Directory role
    // lookup immediately below. It must never be persisted or logged.

    let role = null;
    if (directoryLookupEnabled()) {
      role = await deriveRoleFromDirectory(result.email);
    }

    if (role && VALID_ROLES.includes(role)) {
      // Fully automatic sign-in: role was derived from the Workspace Org
      // Unit, so we can create the anonymous session immediately.
      const lang = req.query.lang === "en" ? "en" : "es";
      await createSession(role, lang, res);
      return res.redirect(`${FRONTEND_URL}#/`);
    }

    // No automatic role available — mark this browser as domain-verified
    // and send it to the role self-selection screen (same UI as dev-login).
    // The verified cookie carries no identity, just a short-lived boolean.
    res.cookie(GOOGLE_VERIFIED_COOKIE, "1", SHORT_COOKIE_OPTS);
    return res.redirect(`${FRONTEND_URL}#/login?google=1`);
  } catch (err) {
    if (String(err.message).startsWith("account_not_in_domain")) {
      return fail("not_a_deusto_account");
    }
    console.error("[auth] google callback failed:", err.message);
    return fail("google_login_failed");
  }
});

// Completes login after Google domain verification: the person picks their
// role (student/staff/faculty/researcher) exactly as in dev-login, and we
// create the same anonymous session record.
router.post("/google/complete", async (req, res, next) => {
  try {
    const verified = req.signedCookies?.[GOOGLE_VERIFIED_COOKIE];
    if (!verified) {
      return res.status(401).json({ error: "google_verification_required" });
    }
    const { role_group, lang_pref } = req.body || {};
    if (!VALID_ROLES.includes(role_group)) {
      return res.status(400).json({ error: "invalid_role_group", allowed: VALID_ROLES });
    }
    const lang = ["es", "en"].includes(lang_pref) ? lang_pref : "es";

    const session = await createSession(role_group, lang, res);
    res.clearCookie(GOOGLE_VERIFIED_COOKIE);
    res.json({ session_active: true, role_group: session.role_group, lang_pref: session.lang_pref });
  } catch (err) {
    next(err);
  }
});

// ─────────────────────────────────────────
// Dev login — role picker with no identity check at all. Useful for local
// development and demos without a Google Cloud OAuth client configured.
// Disable in any real deployment with ENABLE_DEV_LOGIN=false.
// ─────────────────────────────────────────
router.post("/dev-login", async (req, res, next) => {
  try {
    if (!DEV_LOGIN_ENABLED) {
      return res.status(403).json({ error: "dev_login_disabled", message: "Use Google login instead." });
    }
    const { role_group, lang_pref } = req.body || {};
    if (!VALID_ROLES.includes(role_group)) {
      return res.status(400).json({ error: "invalid_role_group", allowed: VALID_ROLES });
    }
    const lang = ["es", "en"].includes(lang_pref) ? lang_pref : "es";

    const session = await createSession(role_group, lang, res);
    res.json({ session_active: true, role_group: session.role_group, lang_pref: session.lang_pref });
  } catch (err) {
    next(err);
  }
});

router.post("/logout", async (req, res, next) => {
  try {
    const sessionId = req.signedCookies?.[SESSION_COOKIE];
    if (sessionId) {
      await pool.query("DELETE FROM sessions WHERE id = $1", [sessionId]);
    }
    res.clearCookie(SESSION_COOKIE);
    res.json({ session_active: false });
  } catch (err) {
    next(err);
  }
});

router.get("/me", (req, res) => {
  if (!req.session) return res.json({ authenticated: false });
  res.json({
    authenticated: true,
    role_group: req.session.role_group,
    lang_pref: req.session.lang_pref,
  });
});

// --- Admin auth (separate, identified staff — see database-schema.sql admins table) ---
// Note: admins are accountable staff and stay on email+password here rather
// than Google SSO, since the admin table intentionally keeps real identity
// (see database-schema.sql comments) and mixing the two flows would blur
// that line. Swapping this for Google SSO restricted to specific admin
// emails is a reasonable follow-up if desired.

router.post("/admin/login", async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: "missing_credentials" });

    const { rows } = await pool.query("SELECT * FROM admins WHERE email = $1 AND is_active = TRUE", [email]);
    if (rows.length === 0) return res.status(401).json({ error: "invalid_credentials" });

    const admin = rows[0];
    const ok = await bcrypt.compare(password, admin.password_hash);
    if (!ok) return res.status(401).json({ error: "invalid_credentials" });

    await pool.query("UPDATE admins SET last_login_at = NOW() WHERE id = $1", [admin.id]);

    res.cookie(ADMIN_COOKIE, admin.id, { ...COOKIE_OPTS, maxAge: 12 * 60 * 60 * 1000 });
    res.json({
      admin_active: true,
      display_name: admin.display_name,
      team: admin.team,
      role: admin.role,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/admin/logout", (req, res) => {
  res.clearCookie(ADMIN_COOKIE);
  res.json({ admin_active: false });
});

router.get("/admin/me", (req, res) => {
  if (!req.admin) return res.json({ authenticated: false });
  res.json({
    authenticated: true,
    display_name: req.admin.display_name,
    team: req.admin.team,
    role: req.admin.role,
  });
});

export default router;
