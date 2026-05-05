# Deusto Voice — Technical Specification
## Version 1.0 · Implementation Blueprint

---

## 1. System overview

Deusto Voice is a Progressive Web App (PWA) with an AI backend layer. It consists of
four subsystems:

```
┌─────────────────────────────────────────────────────────┐
│                    DEUSTO VOICE SYSTEM                  │
│                                                         │
│  ┌──────────────┐    ┌──────────────┐    ┌───────────┐  │
│  │  PWA Client  │◄──►│  REST API    │◄──►│ AI Engine │  │
│  │  (Frontend)  │    │  (Backend)   │    │ (Claude)  │  │
│  └──────────────┘    └──────┬───────┘    └───────────┘  │
│                             │                           │
│                      ┌──────▼───────┐                   │
│                      │  PostgreSQL  │                   │
│                      │  Database    │                   │
│                      └──────────────┘                   │
└─────────────────────────────────────────────────────────┘
```

---

## 2. Technology stack

| Layer | Technology | Rationale |
|---|---|---|
| Frontend | Vanilla JS PWA | No framework overhead; 6 screens; fast to build |
| Backend | Node.js 20 + Express 4 | Simple REST API; good SSO library support |
| Database | PostgreSQL 16 | Open source; JSONB for flexible schemas; Deusto-standard |
| AI Engine | Claude claude-sonnet-4-20250514 via Anthropic API | NLP submission processing + recommendations |
| Auth | SAML 2.0 via passport-saml (Deusto SSO) | No new credentials; anonymous token derived |
| Hosting | EU cloud (Hetzner CX21 minimum) | GDPR; cost-efficient for expected load |
| Analytics | Plausible (self-hosted) | Privacy-first; no cookies; GDPR-compliant |
| Notifications | Web Push API (PWA native) | No app install; browser-native |
| Cache | Redis | Session store + recommendation cache |

---

## 3. Frontend architecture

### PWA manifest
```json
{
  "name": "Deusto Voice",
  "short_name": "Voz Deusto",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#e63c14",
  "lang": "es",
  "icons": [{ "src": "/icon-192.png", "sizes": "192x192", "type": "image/png" }]
}
```

### Screen inventory (MVP)
| Screen ID | Name | Route |
|---|---|---|
| S01 | Home | / |
| S02 | Category select | /submit/category |
| S03 | Submission form (AI-assisted) | /submit/form |
| S04 | Confirmation | /submit/confirm |
| S05 | My Submissions | /my-submissions |
| S06 | Community Feed | /feed |
| S07 | Admin Dashboard | /admin (separate subdomain) |
| S08 | Recommendation feed | /for-you |

### Key frontend behaviours
- **Offline support:** Service worker caches S01, S06, S08; submission queue persisted
  to IndexedDB if offline, synced on reconnect
- **Language toggle:** All strings in `/i18n/es.json` and `/i18n/en.json`; toggled via
  `localStorage.setItem('lang', 'en')` and page reload
- **Anonymous token:** Stored in `sessionStorage` (not `localStorage`) — cleared on tab
  close; prevents cross-session tracking
- **Accessibility:** WCAG 2.1 AA target; keyboard navigable; ARIA labels on all interactive
  elements; contrast ratios verified

---

## 4. Backend API

Full spec in `api-design.md`. Summary of core endpoints:

| Method | Endpoint | Description |
|---|---|---|
| POST | /auth/sso/callback | SAML callback; issues anonymous session token |
| POST | /api/submissions | Create new submission (triggers AI processing) |
| GET | /api/submissions/mine | List current user's submissions + status |
| GET | /api/feed | Community feed (anonymised submissions) |
| POST | /api/feed/:id/agree | Toggle agreement on a submission |
| GET | /api/recommendations | AI-powered participation recommendations |
| POST | /api/admin/respond | Admin posts response to a submission |
| PATCH | /api/admin/submissions/:id | Update submission status + routing |
| GET | /api/admin/dashboard | Admin summary view |
| GET | /api/stats | Public statistics (submission counts, SLA rates) |

---

## 5. Database schema

See `database-schema.sql` for full DDL. Core tables:

**`sessions`** — Anonymous session tokens (no PII)
```
id (uuid), role_group (enum: student|staff|faculty|researcher),
created_at, expires_at, lang_pref (es|en)
```

**`submissions`** — Core submissions table
```
id (uuid), session_id (fk→sessions), category (varchar),
raw_text (text), ai_processed_text (text), ai_category_override (varchar),
ai_sentiment (float), created_at, updated_at
```

**`submission_status`** — Status lifecycle
```
id (uuid), submission_id (fk), status (enum: received|routed|in_review|responded|resolved),
responsible_team (varchar), sla_deadline (timestamp),
changed_at, changed_by_admin (uuid)
```

**`agreements`** — Agreement mechanic
```
id (uuid), submission_id (fk), session_id (fk), created_at
-- Unique constraint: (submission_id, session_id)
```

**`responses`** — Admin responses
```
id (uuid), submission_id (fk), response_text (text),
admin_id (uuid), is_public (bool), created_at
```

**`opportunities`** — Participation opportunities for recommendations
```
id (uuid), title (varchar), description (text), category (varchar),
target_roles (text[]), date_from (timestamp), date_to (timestamp),
location (varchar), organiser (varchar), url (varchar), created_at
```

**`recommendation_events`** — Tracks what was recommended to whom
```
id (uuid), session_id (fk), opportunity_id (fk), score (float),
shown_at, clicked (bool), submitted_feedback (bool)
```

---

## 6. Authentication & anonymisation design

```
User authenticates via Deusto SSO (SAML 2.0)
         │
         ▼
SAML assertion received (contains: email, role, faculty)
         │
         ▼
Backend derives:
  - role_group (student | staff | faculty | researcher)
    [derived from SAML role attribute, NOT stored]
  - lang_pref (from browser Accept-Language header)
         │
         ▼
Backend DISCARDS: email, name, student ID, faculty — all PII
         │
         ▼
Backend CREATES: anonymous session UUID + role_group token
         │
         ▼
Session UUID stored in PostgreSQL sessions table (no PII)
Session UUID sent to client as httpOnly cookie (SameSite=Strict)
         │
         ▼
All subsequent API calls authenticated via session UUID only
```

**Privacy guarantee:** Even a full database dump reveals no personal information.
The session UUID cannot be reverse-mapped to an individual without access to the
Deusto SSO system AND the session table AND a lookup key that is never stored.

---

## 7. AI engine architecture (see also ai-engine-spec.md)

The AI layer has three functions:

### 7a. Submission processing (on POST /api/submissions)
```
User submits raw text
    │
    ▼
Claude API call (claude-sonnet-4-20250514):
  System: "You are processing a university participation submission. Extract:
           1. Cleaned text (remove PII-like patterns, keep meaning)
           2. Category (from: spaces, teaching, services, digital, campus-life, other)
           3. Sentiment score (-1.0 to 1.0)
           4. Urgency (low|medium|high)
           5. Key themes (max 3 tags)
           Output JSON only."
  User: [raw submission text]
    │
    ▼
Structured JSON stored in submissions table
Category override applied if AI confidence > 0.85
Routing triggered based on category → team mapping
```

### 7b. Recommendation engine (on GET /api/recommendations)
```
Request received with session token (role_group known)
    │
    ▼
Fetch: user's submission history (themes, categories)
Fetch: user's agreement history (what they endorsed)
Fetch: upcoming opportunities from opportunities table
    │
    ▼
Claude API call:
  System: "You are a participation recommendation engine for a university.
           Given a user's engagement profile and available opportunities,
           rank and explain the top 3 most relevant opportunities.
           Output JSON: [{id, relevance_score, reason_one_sentence}]"
  User: {profile: {...}, opportunities: [...]}
    │
    ▼
Ranked opportunities returned, cached in Redis for 4 hours
Logged to recommendation_events table
```

### 7c. Response drafting assistant (admin-only)
```
Admin opens a submission to respond
    │
    ▼
Claude API call:
  System: "You are helping a university administrator draft a response to a
           community member's submission. Be direct, warm, and specific.
           Acknowledge the concern, state what action is being taken or why
           not, and give a concrete next step or timeline. Max 150 words.
           Output plain text only."
  User: {submission_text, category, responsible_team, action_taken}
    │
    ▼
Draft response shown to admin for editing before sending
Admin edits and approves — AI draft is never sent unreviewed
```

---

## 8. Security considerations

- **Rate limiting:** 5 submissions per session per 24 hours (prevent spam)
- **Content moderation:** AI pre-screens submissions for clearly harmful content
  before storage; flagged submissions go to admin review queue, not live feed
- **HTTPS only:** All endpoints behind TLS; HSTS header set
- **CSRF protection:** SameSite=Strict cookie; CSRF token on state-changing requests
- **SQL injection:** All queries use parameterised statements (pg library)
- **XSS:** Output sanitised via DOMPurify on client; Content-Security-Policy header
- **Data retention:** Sessions expire after 30 days of inactivity; submissions retained
  for 3 years per university records policy; agreed by DPO

---

## 9. Performance targets

| Metric | Target |
|---|---|
| Home screen load (3G) | < 2 seconds |
| Submission round-trip (including AI processing) | < 4 seconds |
| Recommendation load | < 2 seconds (cached) / < 6 seconds (cold) |
| Community feed load | < 1 second |
| Concurrent users (peak) | 500 (launch estimate) |
| Uptime SLA | 99.5% (university hours) |

---

## 10. Monitoring and observability

- **Application logs:** Winston (Node.js) → structured JSON → log aggregator
- **Error tracking:** Sentry (EU-hosted instance)
- **Uptime monitoring:** UptimeRobot (5-min checks; SMS alert to tech lead)
- **AI costs:** Anthropic usage dashboard; budget alert at 80% of monthly limit
- **Database:** pg_stat_statements for slow query detection; weekly vacuum
- **Analytics:** Plausible dashboard showing: daily active users, submission rate,
  feature engagement, language split
