import { pool } from "../db.js";

export const SESSION_COOKIE = "dv_session";
export const ADMIN_COOKIE = "dv_admin";
export const GOOGLE_OAUTH_COOKIE = "dv_google_oauth"; // short-lived: {state, codeVerifier}
export const GOOGLE_VERIFIED_COOKIE = "dv_google_verified"; // short-lived: "1" once domain-verified

// Attaches req.session (anonymous session row) if a valid session cookie is present.
// Does not reject the request — routes decide whether a session is required.
export async function attachSession(req, res, next) {
  try {
    const sessionId = req.signedCookies?.[SESSION_COOKIE];
    if (!sessionId) return next();

    const { rows } = await pool.query(
      "SELECT * FROM sessions WHERE id = $1 AND expires_at > NOW()",
      [sessionId]
    );
    if (rows.length === 0) return next();

    req.session = rows[0];
    // Fire-and-forget last_active_at bump.
    pool.query("UPDATE sessions SET last_active_at = NOW() WHERE id = $1", [sessionId]).catch(() => {});
    next();
  } catch (err) {
    next(err);
  }
}

export function requireSession(req, res, next) {
  if (!req.session) {
    return res.status(401).json({ error: "no_active_session", message: "Log in first (POST /api/auth/dev-login)." });
  }
  next();
}

export async function attachAdmin(req, res, next) {
  try {
    const adminId = req.signedCookies?.[ADMIN_COOKIE];
    if (!adminId) return next();

    const { rows } = await pool.query("SELECT * FROM admins WHERE id = $1 AND is_active = TRUE", [adminId]);
    if (rows.length === 0) return next();

    req.admin = rows[0];
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(req, res, next) {
  if (!req.admin) {
    return res.status(401).json({ error: "no_admin_session", message: "Admin login required." });
  }
  next();
}
