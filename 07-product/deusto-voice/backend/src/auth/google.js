// Google Workspace SSO for Deusto Voice.
//
// Deusto accounts are hosted in Google Workspace ("Google Apps"), so this
// replaces/augments the SAML flow described in technical-spec.md §6 with
// Google's OAuth 2.0 / OpenID Connect Authorization Code flow (+ PKCE).
//
// The privacy guarantee from the original spec is preserved exactly:
// Google is used ONLY to prove "this person owns a @<hosted domain> Google
// Workspace account" — email, name, and Google's subject ID are read from
// the verified ID token for that one check and are never written to the
// database or logs. What ends up in `sessions` is identical to the dev-login
// path: a role_group and a lang_pref, nothing identifying.
//
// Google Workspace does not expose "is this user a student/faculty/staff"
// via a normal OIDC scope (unlike a SAML assertion configured with a role
// attribute). Two options are supported:
//   1. Default: after domain verification, the person self-selects their
//      role (same UI as dev-login) — see /api/auth/google/complete.
//   2. Optional: if GOOGLE_ADMIN_IMPERSONATE_EMAIL + GOOGLE_ADMIN_SA_KEY_JSON
//      are configured, deriveRoleFromDirectory() looks up the user's Org
//      Unit via the Admin SDK Directory API (domain-wide delegation) and
//      maps it to a role_group automatically — the email is used for that
//      single lookup and then discarded, same as everywhere else.

import { OAuth2Client } from "google-auth-library";
import crypto from "node:crypto";

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI;
const HOSTED_DOMAIN = process.env.GOOGLE_HOSTED_DOMAIN || "deusto.es";

export function googleLoginEnabled() {
  return Boolean(CLIENT_ID && CLIENT_SECRET && REDIRECT_URI);
}

export function hostedDomain() {
  return HOSTED_DOMAIN;
}

function client() {
  return new OAuth2Client({ clientId: CLIENT_ID, clientSecret: CLIENT_SECRET, redirectUri: REDIRECT_URI });
}

// PKCE: generate a verifier/challenge pair so the auth code can't be
// replayed by anything that only sees the redirect URL (e.g. browser
// history, referrer headers, proxy logs).
export function generatePkce() {
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto.createHash("sha256").update(codeVerifier).digest("base64url");
  return { codeVerifier, codeChallenge };
}

export function generateState() {
  return crypto.randomBytes(16).toString("hex");
}

export function buildAuthUrl({ state, codeChallenge }) {
  return client().generateAuthUrl({
    access_type: "online",
    scope: ["openid", "email", "profile"],
    state,
    code_challenge_method: "S256",
    code_challenge: codeChallenge,
    // Pre-filters Google's account chooser to the Deusto Workspace. This is
    // a UX nicety only — the security check is the server-side `hd` /
    // `email_verified` verification below, never trust the client for this.
    hd: HOSTED_DOMAIN,
    prompt: "select_account",
  });
}

// Exchanges the authorization code, verifies the ID token's signature,
// issuer, audience and expiry via Google's published JWKS (google-auth-library
// handles all of this), and enforces that the account belongs to Deusto's
// Google Workspace domain.
//
// Returns only the minimal, transient fields needed by the caller — nothing
// here should ever be persisted.
export async function verifyGoogleLogin({ code, codeVerifier }) {
  const oauth2 = client();
  const { tokens } = await oauth2.getToken({ code, codeVerifier });

  if (!tokens.id_token) {
    throw new Error("Google did not return an ID token");
  }

  const ticket = await oauth2.verifyIdToken({ idToken: tokens.id_token, audience: CLIENT_ID });
  const payload = ticket.getPayload();

  if (!payload) throw new Error("Could not verify Google ID token");
  if (!payload.email_verified) throw new Error("Google account email is not verified");

  // hd = "hosted domain" claim, present for Google Workspace accounts.
  // This is the real security boundary: only accept accounts whose Workspace
  // domain matches Deusto's.
  if (payload.hd !== HOSTED_DOMAIN) {
    throw new Error(`account_not_in_domain:${HOSTED_DOMAIN}`);
  }

  return {
    verified: true,
    hostedDomain: payload.hd,
    // Kept only transiently in memory for this request (e.g. to attempt an
    // optional Directory API role lookup) — the route handler must not
    // persist or log this.
    email: payload.email,
  };
}

// Optional, disabled unless explicitly configured: derive role_group from
// the person's Google Workspace Organizational Unit via the Admin SDK
// Directory API (requires a service account with domain-wide delegation,
// impersonating a Workspace admin — see README for setup). Falls back to
// null (→ self-selection in the UI) if not configured or the lookup fails.
export function directoryLookupEnabled() {
  return Boolean(process.env.GOOGLE_ADMIN_IMPERSONATE_EMAIL && process.env.GOOGLE_ADMIN_SA_KEY_JSON);
}

const OU_ROLE_MAP = [
  { pattern: /student|alumno|alumnado/i, role: "student" },
  { pattern: /faculty|docente|profesorado/i, role: "faculty" },
  { pattern: /research|investigaci/i, role: "researcher" },
  { pattern: /staff|pas|administraci/i, role: "staff" },
];

export async function deriveRoleFromDirectory(email) {
  if (!directoryLookupEnabled()) return null;
  try {
    const { google } = await import("googleapis");
    const key = JSON.parse(process.env.GOOGLE_ADMIN_SA_KEY_JSON);
    const auth = new google.auth.JWT({
      email: key.client_email,
      key: key.private_key,
      scopes: ["https://www.googleapis.com/auth/admin.directory.user.readonly"],
      subject: process.env.GOOGLE_ADMIN_IMPERSONATE_EMAIL,
    });
    const admin = google.admin({ version: "directory_v1", auth });
    const { data } = await admin.users.get({ userKey: email, projection: "basic" });
    const ou = data.orgUnitPath || "";
    const match = OU_ROLE_MAP.find((m) => m.pattern.test(ou));
    return match ? match.role : null;
  } catch (err) {
    console.error("[google] directory role lookup failed, falling back to self-selection:", err.message);
    return null;
  }
}
