# Deusto Voice — Reference Implementation

A working implementation of **Deusto Voice**, built from the specs in
[`06-implement/`](https://github.com/dipina/design-thinking-AI-powered/tree/main/06-implement)
of the `design-thinking-AI-powered` repository (`technical-spec.md`, `api-design.md`,
`database-schema.sql`, `ai-engine-spec.md`). Deployable with a single
`docker compose up`.

**Design goal of this build:** run entirely locally by default. The NLP/AI layer
described in `ai-engine-spec.md` (submission understanding, moderation,
recommendation reasoning, response drafting) has a fully local, dependency-free
heuristic implementation. If you set `ANTHROPIC_API_KEY`, the same four
functions are transparently upgraded to call the Claude API instead — with
automatic fallback to the local version if a call ever fails. Nothing else
about the app changes.

**Login is Google Workspace SSO.** Deusto accounts are hosted in Google
Workspace ("Google Apps"), so sign-in is Google OAuth 2.0 / OpenID Connect,
restricted to the university's Workspace domain — see
[Google SSO setup](#google-sso-setup) below.

**Looking for the business case instead of the code?** See
[`business-plan/`](./business-plan/) for an editable Business Model Canvas
(PowerPoint) and a full sustainability plan for taking this from an IT
department pilot to an institutionally-funded service.

---

## Quick start

```bash
cp .env.example .env
# (optional) edit .env — set ANTHROPIC_API_KEY to enable Claude-powered NLP,
# and GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET to enable Google login
# (see "Google SSO setup" below). Both are optional: the app runs fully
# locally without either.

docker compose up --build
```

- App: http://localhost:8080
- API directly: http://localhost:4000/api
- Admin login: http://localhost:8080/#/admin/login
  - default email/password come from `.env` (`ADMIN_DEFAULT_EMAIL` /
    `ADMIN_DEFAULT_PASSWORD`, default `admin@deusto.es` / `ChangeMe123!`) —
    **change these before any real deployment.** Admins stay on email +
    password rather than Google SSO (see rationale in the code comments) —
    they're accountable staff whose identity is intentionally not anonymised.

If `GOOGLE_CLIENT_ID` isn't set, the app falls back to a role-picker
"dev login" with no identity check at all — useful for local development,
but it must be disabled (`ENABLE_DEV_LOGIN=false`) once Google login is
configured for anything resembling production.

---

## Google SSO setup

Community member login (not admin login) uses Google OAuth 2.0 / OpenID
Connect, restricted to Deusto's Google Workspace domain. This replaces the
SAML flow sketched in `technical-spec.md §6` — same privacy guarantee, just
using Google's IdP instead of a generic SAML one.

### 1. Create the OAuth client in Google Cloud Console

1. In [Google Cloud Console](https://console.cloud.google.com/), create (or
   pick) a project — it does **not** need to be inside the `deusto.es`
   Workspace itself, any GCP project can issue an OAuth client that restricts
   sign-in to another Workspace domain.
2. **APIs & Services → OAuth consent screen**: User type **Internal** if this
   project *is* inside the Deusto Workspace (simplest, restricts the consent
   screen to the org automatically), otherwise **External** with publishing
   status suitable for your rollout. Add the `openid`, `email`, and `profile`
   scopes.
3. **APIs & Services → Credentials → Create Credentials → OAuth client ID**,
   application type **Web application**.
4. **Authorized redirect URIs**: add exactly the value you'll set as
   `GOOGLE_REDIRECT_URI`, e.g. `http://localhost:8080/api/auth/google/callback`
   for local Docker Compose, or `https://voz.deusto.es/api/auth/google/callback`
   in production. Must match byte-for-byte.
5. Copy the generated **Client ID** and **Client secret**.

### 2. Configure the app

In `.env`:

```bash
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=http://localhost:8080/api/auth/google/callback
GOOGLE_HOSTED_DOMAIN=deusto.es
FRONTEND_URL=http://localhost:8080/
ENABLE_DEV_LOGIN=false
```

`GOOGLE_HOSTED_DOMAIN` is the actual security boundary, not just a UI filter:
the backend verifies the `hd` claim in Google's signed ID token server-side
and rejects any account outside that domain, even if someone tampers with the
client-side request.

### 3. How the flow works (and what stays anonymous)

```
Person clicks "Continue with Google"
        │
        ▼
GET /api/auth/google/start
  → generates PKCE verifier/challenge + CSRF state, stores them in a
    short-lived signed cookie, redirects to Google
        │
        ▼
Google's account chooser (pre-filtered to @deusto.es via the `hd` param,
but that's UX only — not the security check)
        │
        ▼
GET /api/auth/google/callback?code=...&state=...
  → validates state, exchanges the code for tokens, verifies the ID token's
    signature/issuer/audience via Google's published keys (google-auth-library)
  → checks token.hd === GOOGLE_HOSTED_DOMAIN and email_verified === true
  → if hd doesn't match: rejected, redirected back with an error — the
    email/name from that token are discarded immediately, nothing is stored
        │
        ▼
Domain verified. Google doesn't expose "is this person a student, faculty,
or staff member" through a normal OIDC scope (unlike a SAML assertion with a
role attribute), so by default the person is asked to self-select their role
— same UI as dev-login, same anonymous `sessions` row created
(role_group + lang_pref only). See "Optional: automatic role lookup" below
to skip this step.
```

The result is identical to the dev-login path from a data-storage point of
view: nothing in the `sessions` table or anywhere else ever contains a name,
email, or Google account ID. Google is used purely as a one-time membership
check.

### Optional: automatic role lookup via the Admin SDK Directory API

If you want role_group assigned automatically (e.g. from each person's
Google Workspace Organizational Unit — `/Students`, `/Faculty`, `/Staff`,
etc.) instead of asking them to pick it:

1. Create a Google Cloud service account, enable **domain-wide delegation**,
   and authorize it in the Workspace Admin console for the scope
   `https://www.googleapis.com/auth/admin.directory.user.readonly`.
2. Add `google-api-python-client` to `backend/requirements.txt` (kept optional/out
   of the default install since most deployments won't need it).
3. Set in `.env`:
   ```bash
   GOOGLE_ADMIN_IMPERSONATE_EMAIL=workspace-admin@deusto.es
   GOOGLE_ADMIN_SA_KEY_JSON={"type":"service_account", ...}
   ```
4. `backend/app/auth/google.py`'s `derive_role_from_directory()` will then look
   up each verified account's `orgUnitPath` and map it to a role via a small
   pattern table (`_OU_ROLE_MAP`) — adjust the patterns to match Deusto's
   actual OU structure. The email is used for that single lookup and
   discarded immediately after, same as everywhere else. If the lookup fails
   or returns no match, the person falls back to self-selecting their role —
   the flow never breaks because of this.

---

## Demo data & user journey

A fresh `docker compose up` gives you an empty platform: real schema, real AI
engine, zero submissions. To actually *see* categorisation, moderation,
agreements, recommendations, and the admin response loop working, seed it
with synthetic-but-realistic community activity:

```bash
docker compose up --build -d
docker compose exec backend python scripts/seed_demo_data.py
```

(Or, running the backend outside Docker: `BASE_URL=http://localhost:4000
python backend/scripts/seed_demo_data.py`.)

**This does not write to the database directly.** It's a script that logs in
as six different anonymous sessions and calls the *same* REST API a browser
would — so every submission genuinely goes through AI categorisation,
sentiment/urgency scoring, theme extraction, PII redaction, and the
moderation pre-screen; every agreement is a real toggle between distinct
sessions; every admin response goes through the real draft → edit → send
flow. It prints a full transcript, ending with something like:

```
=== 4. Warming personalised recommendations for a couple of personas ===
✓ Persona A — student, ES recommendations (source: local):
   - Presupuesto Participativo 2026 (score 0.55) — "Has apoyado propuestas
     similares de spaces de otras personas de la comunidad."
   ...
=== 5. Admin triage: routing, AI-drafted responses, and one overdue example ===
✓ AI draft generated for the wifi submission:
   "Gracias por comunicarlo — entendemos cómo te afecta esta situación. El
   equipo de IT Services Helpdesk está investigando el problema. ..."
```

It's safe to re-run — it just adds another batch on top. For a clean slate,
`docker compose down -v` (drops the `db_data` volume) and start again.

### What gets seeded

Six anonymous sessions ("personas" — a label used only in the script's own
console output, never sent to the API or stored anywhere), covering every
`role_group` and both languages:

| Persona | Role | What they submit |
|---|---|---|
| A | student (ES) | Broken wifi in Building 4 (urgent, exam-blocking) · cafeteria hours |
| B | student (ES) | Poorly lit classrooms · positive feedback on a new study space |
| C | staff (ES) | Broken elevator · buggy virtual campus platform · **exposed electrical cable near a staircase (safety)** |
| D | faculty (EN) | Overlapping exam schedules · missing projectors |
| E | researcher (ES) | No dedicated research workspace · full researcher parking |
| F | student (ES) | A spam-pattern submission, deliberately, to demonstrate moderation |

Plus ~10 cross-session agreements (so the community feed's "most supported"
sort has real variation), two AI-warmed recommendation lookups, and a full
admin pass: one submission resolved via an **AI-drafted, human-edited**
response; one safety-flagged submission resolved same-day; one left
`in_review` with no response yet (a live queue item); one deliberately
**overdue** (SLA deadline set 3 days in the past, so the admin dashboard's
overdue counter is non-zero); and one resolved with a fully manual response.

### Demo user journey

A step-by-step walkthrough that touches every feature, using the seeded data
above. Do the community-member steps and the admin steps in two different
browser sessions (or one normal + one incognito window) since they're
separate login systems.

**1. Sign in as a community member**
Open http://localhost:8080. If Google SSO is configured, click
*"Continuar con Google"* — sign in with a `@<hosted domain>` account. If not
(`ENABLE_DEV_LOGIN=true`, the default), the login screen shows the role
picker directly. Pick **student**. No name or email is ever asked for or
stored — check `docker compose exec db psql -U deusto -d deusto_voice -c
"select * from sessions limit 3;"` afterwards and confirm there's no PII
column even that could hold it.

**2. Submit a proposal → watch the AI engine work**
Go to *Submit*, pick a category (or don't worry about getting it exactly
right — the AI can override it), and write something like: *"El proyector
del aula 3 del edificio de empresariales lleva dos semanas sin funcionar."*
Submit it. You're shown an SLA deadline and how many others in your category
have submitted recently. Go to *My submissions* — the text shown is the
AI-cleaned version, and if you inspect the response via `curl
localhost:4000/api/submissions/<id>` (with your session cookie) you'll see
`ai_category`, `ai_sentiment`, `ai_urgency`, and `ai_themes` all populated.

**3. Browse the community feed**
Go to *Community*. Switch the sort to *"Most supported"* — the seeded wifi
submission from Persona A should be at or near the top with 4 agreements.
Filter by category (*Digital*, *Spaces*, etc.) and watch the list narrow.
Tap **Agree** on a submission that isn't yours — the count updates instantly
and the button toggles to "✓ Agreed"; tap it again to withdraw. Try agreeing
on your own submission from step 2 — it's rejected
(`cannot_agree_own_submission`), matching the spec's rule.
Note: Persona F's spam submission from the seed script does **not** appear
here — it was caught by the content moderation pre-screen.

**4. Check personalised recommendations**
Go to *For You*. Because you submitted something in step 2, the
recommendation engine (local heuristic, or Claude if `ANTHROPIC_API_KEY` is
set) has something to reason about — you'll see 1-3 opportunities with a
relevance bar and a one-sentence, personalised reason, e.g. *"Has planteado
temas de spaces antes — esto conecta directamente con lo que te importa."*
If you haven't submitted or agreed on anything yet, you'll likely see fewer
or none — the engine deliberately returns fewer than 3 rather than padding
with weak matches.

**5. Switch to the admin view**
Go to http://localhost:8080/#/admin/login and log in with
`ADMIN_DEFAULT_EMAIL` / `ADMIN_DEFAULT_PASSWORD` from your `.env`. The
dashboard shows **pending**, **overdue** (1, from the seeded projectors
submission), **my team's queue**, today's SLA compliance, and this week's top
themes. Below it, the submission list — try the urgency badges: the seeded
cable submission shows `urgency-high`.

**6. Draft and send a response with AI, human-in-the-loop**
Open your own submission from step 2 (or any pending one), click *Responder /
Estado*, then *Generar borrador con IA*. A draft appears in the same
category/team/tone described in `ai-engine-spec.md` Module 3. Try clicking
**Send** immediately — it's disabled (`admin_draft_editing_required`). Edit
at least one word, and Send becomes active. Send it, and set status to
*Resuelto*.

**7. Close the loop as the community member**
Switch back to your community-member session and go to *My submissions* —
your submission now shows the official response in a highlighted box, and
its status badge has changed to *Resuelto*. This is the "submission → action
→ visible outcome" loop the spec's governance model requires.

**8. Check the public stats**
Go to *Home* (or `curl localhost:4000/api/stats`, unauthenticated) — the
submissions-this-month, SLA compliance %, resolved count, and active
opportunities counters all reflect the seeded + your own activity.

---

## Architecture

```
┌─────────────┐      ┌───────────────┐      ┌────────────────────┐
│  frontend    │◄────►│   backend     │◄────►│ postgres (16)      │
│  (nginx +    │      │  (Python +    │      │ - all app data     │
│  vanilla JS  │      │   FastAPI)    │      └────────────────────┘
│  PWA)        │      │               │◄────►┌────────────────────┐
└─────────────┘      │  ai/local_ai │      │ redis (7)          │
                       │  (default)    │      │ - recommendation   │
                       │      or       │      │   cache (4h TTL)   │
                       │  ai/claude_ai │      └────────────────────┘
                       │  (opt-in)     │◄─── optional ───► api.anthropic.com
                       └───────────────┘
```

4 containers: `db` (Postgres 16), `redis` (Redis 7), `backend` (Python/FastAPI
API + AI engine, served by Uvicorn), `frontend` (nginx serving the static PWA
and proxying `/api` to the backend so the browser only ever talks to one
origin).

### What's implemented from the spec

- **Database** (`database-schema.sql`): all tables, views, triggers, and the
  `category_routing` config table, adapted 1:1 — plus a `password_hash` column
  on `admins` (needed since there's no external IdP here) and a bugfix (see
  below).
- **REST API** (`api-design.md`): submissions, community feed + agreement
  mechanic, recommendations, public stats, and the full admin surface
  (dashboard, submission list/patch/respond/draft, opportunities CRUD).
- **AI engine** (`ai-engine-spec.md`): all four modules —
  1. Submission NLP processor (category, sentiment, urgency, themes, PII
     redaction, language detection)
  2. Recommendation engine (role/theme/agreement-based scoring + personalised
     one-sentence reasons, in the user's language)
  3. Admin response drafting assistant (human-in-the-loop: the UI won't let an
     admin send an AI draft it hasn't edited)
  4. Content moderation pre-screen (biased toward *not* flagging, per spec —
     criticism of the university is never treated as a violation)
- **Privacy/anonymity model** (`technical-spec.md §6`): sessions store only a
  `role_group` and `lang_pref`, never PII; the session cookie is `httpOnly` +
  `SameSite`. Login is Google Workspace OAuth/OIDC (see
  [Google SSO setup](#google-sso-setup)) — Google is used only to verify
  domain membership, and the verified email/name are discarded immediately
  rather than stored, matching the spec's SAML-based anonymisation design.
- **Governance surface**: SLA deadlines per category, status lifecycle,
  public responses, category routing table.

### Deliberate simplifications vs. the spec

- **Auth**: real Google Workspace OAuth/OIDC login (see above) replaces the
  spec's generic SAML flow — Deusto's actual IdP is Google Apps, so this is
  arguably closer to production than the SAML sketch in `technical-spec.md`.
  A no-identity-check role-picker ("dev login") is also included, gated by
  `ENABLE_DEV_LOGIN`, for local development without a Google Cloud OAuth
  client configured — disable it (`ENABLE_DEV_LOGIN=false`) for anything real.
  Google Workspace doesn't expose a role attribute the way a SAML assertion
  can be configured to, so by default the person self-selects their role
  after domain verification; an optional Admin SDK Directory API lookup can
  automate that too (see setup section).
- **Backend language**: `technical-spec.md` recommends Node.js 20 + Express;
  this build uses **Python + FastAPI** (Uvicorn, asyncpg, `redis`, `httpx`)
  instead. The API surface, database schema, AI engine behaviour, and Google
  SSO flow are otherwise identical — the frontend talks to this backend
  without any changes. Pick whichever stack your team is more comfortable
  maintaining; nothing about the architecture depends on the choice.
- **Frontend**: single-page vanilla JS app with hash routing instead of a full
  offline-first PWA; a service worker still precaches the app shell.
- **Hosting/Analytics/Sentry/Plausible**: not included — this is meant to run
  anywhere via Docker Compose, not tied to Hetzner/EU hosting specifics.
- **SLA "business days"**: the original `database-schema.sql` used
  `INTERVAL '10 business days'`, which Postgres doesn't support (no such
  unit). Fixed here to a category-aware calendar-day approximation driven by
  `category_routing.sla_days`.

---

## AI engine: local vs. Claude

| Task | Local implementation | With `ANTHROPIC_API_KEY` set |
|---|---|---|
| Submission processing | Keyword/regex category detection, lexicon-based sentiment, urgency keyword matching, PII redaction (email/phone/name patterns) | Claude call using the exact system prompt from `ai-engine-spec.md` Module 1 |
| Content moderation | Small pattern-based harassment/spam blocklist, biased toward `is_appropriate: true` | Claude call using Module 4's prompt |
| Recommendations | Rule-based scoring (role match, theme/category overlap, agreement history, closing-soon boost) + templated reason sentences in ES/EN | Claude call using Module 2's prompt for genuinely personalised reasoning |
| Response drafting | Templated draft assembled from category/team/status/known context | Claude call using Module 3's prompt |

Every Claude call falls back to the local implementation automatically on any
API error, so a bad key or an outage never breaks submission or recommendation
flows. Prompts are versioned in `backend/app/ai/prompts.json`, matching the
"prompts stored in config, not hardcoded" requirement in the spec.

Set `ANTHROPIC_MODEL` in `.env` to change the model (defaults to
`claude-sonnet-4-6`).

---

## Project layout

```
docker-compose.yml
.env.example
backend/
  Dockerfile
  requirements.txt
  db/
    init.sql        # schema (adapted from database-schema.sql)
    seed.sql         # sample opportunities
  app/
    main.py           # FastAPI app entry point, routers, lifespan startup
    config.py          # environment variable reading
    db.py / redis_client.py
    security.py        # signed-cookie helpers
    deps.py             # session/admin auth dependencies
    auth/
      google.py          # Google Workspace OAuth/OIDC
    routers/
      auth.py, submissions.py, feed.py, recommendations.py, stats.py, admin.py
    ai/
      engine.py           # local-vs-Claude switch
      local_ai.py          # heuristic NLP (default)
      claude_ai.py          # Claude API calls (opt-in)
      prompts.json           # versioned system prompts from ai-engine-spec.md
    utils/bootstrap_admin.py
  scripts/
    seed_demo_data.py  # populates realistic synthetic activity via the real API
frontend/
  Dockerfile
  nginx.conf
  public/
    index.html, manifest.json, sw.js
    css/style.css
    js/api.js, js/app.js
    i18n/es.json, i18n/en.json
    icons/
business-plan/
  README.md
  business-plan.md                          # full narrative business plan
  Deusto-Voice-Business-Model-Canvas.pptx    # editable Business Model Canvas
```

---

## API surface

See `api-design.md` in the original repo for the full reference; this build
implements:

```
GET    /api/auth/config             (which login methods are available)
GET    /api/auth/google/start       (redirects to Google)
GET    /api/auth/google/callback    (Google redirects back here)
POST   /api/auth/google/complete    (role self-selection after domain verification)
POST   /api/auth/dev-login          (dev-only stand-in, disable via ENABLE_DEV_LOGIN=false)
POST   /api/auth/logout
GET    /api/auth/me
POST   /api/auth/admin/login
POST   /api/auth/admin/logout
GET    /api/auth/admin/me

POST   /api/submissions
GET    /api/submissions/mine
GET    /api/submissions/:id

GET    /api/feed
POST   /api/feed/:id/agree

GET    /api/recommendations
POST   /api/recommendations/:id/click

GET    /api/stats

GET    /api/admin/dashboard
GET    /api/admin/submissions
PATCH  /api/admin/submissions/:id
POST   /api/admin/submissions/:id/draft
POST   /api/admin/submissions/:id/respond
GET    /api/admin/opportunities
POST   /api/admin/opportunities
PATCH  /api/admin/opportunities/:id
DELETE /api/admin/opportunities/:id
```

---

## Operational notes

- **Rate limiting**: `SUBMISSION_DAILY_LIMIT` (default 5) submissions per
  session per rolling 24h, per `technical-spec.md §8`.
- **Recommendation caching**: Redis, 4h TTL, invalidated on new submission,
  new agreement, or admin status/response changes for that user's session.
- **Data retention**: documented as SQL comments in `db/init.sql`
  (`technical-spec.md §8`) — not automated in this reference build (would be a
  `pg_cron` job in production, as the spec notes).
- **Moderation**: flagged submissions are stored but excluded from the public
  feed (`moderation_flagged = TRUE`); still visible to the person who wrote
  them and to admins.

---

## Local development (without Docker)

```bash
# Postgres + Redis running locally, then:
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
DATABASE_URL=postgres://user:pass@localhost:5432/deusto_voice \
REDIS_URL=redis://localhost:6379 \
SESSION_SECRET=dev \
uvicorn app.main:app --reload --port 4000
```

Interactive API docs (Swagger UI, auto-generated by FastAPI) are then
available at `http://localhost:4000/docs`.

The frontend is static — open `frontend/public/index.html` via any static
server, or just use the Docker Compose `frontend` service, which proxies
`/api` for you.
