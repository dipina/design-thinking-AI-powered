# Deusto Voice — REST API Design
## Version 1.0

Base URL: `https://api.vozdeusto.es/v1`
Authentication: Session cookie (httpOnly, SameSite=Strict) issued after SSO
Content-Type: `application/json`

---

## Authentication

### POST /auth/sso/initiate
Redirects to Deusto SAML SSO endpoint.
No body required.

### POST /auth/sso/callback
SAML assertion handler. Issues anonymous session.
**Response:**
```json
{ "session_active": true, "role_group": "student", "lang_pref": "es" }
```

### POST /auth/logout
Clears session cookie and deletes session from DB.

---

## Submissions

### POST /api/submissions
Create a new submission.
**Request:**
```json
{
  "category": "spaces",
  "raw_text": "El WiFi del edificio 4 lleva meses roto...",
  "context_text": "Ocurre especialmente en la segunda planta.",
  "lang": "es"
}
```
**Response 201:**
```json
{
  "id": "uuid",
  "status": "received",
  "sla_deadline": "2025-11-14T23:59:00Z",
  "community_count_in_category": 23,
  "ai_processing": "queued"
}
```
**Errors:** 400 (validation), 429 (rate limit: 5/day per session)

---

### GET /api/submissions/mine
Returns current session's submissions with status.
**Response 200:**
```json
{
  "submissions": [
    {
      "id": "uuid",
      "category": "spaces",
      "cleaned_text": "El WiFi del edificio 4...",
      "created_at": "2025-11-03T14:22:00Z",
      "status": "in_review",
      "responsible_team": "IT Services Helpdesk",
      "sla_deadline": "2025-11-14T23:59:00Z",
      "agreement_count": 31,
      "response": null
    }
  ]
}
```

---

### GET /api/submissions/:id
Single submission detail (must belong to current session).

---

## Community Feed

### GET /api/feed
Returns anonymised community submissions ordered by recency (default) or agreements.
**Query params:**
- `sort`: `recent` (default) | `agreed`
- `category`: filter by category
- `limit`: 20 (default), max 50
- `offset`: for pagination

**Response 200:**
```json
{
  "items": [
    {
      "id": "uuid",
      "category": "spaces",
      "text": "El WiFi del edificio 4...",
      "agreement_count": 31,
      "my_agreement": true,
      "status": "in_review",
      "created_at": "2025-11-03T14:22:00Z"
    }
  ],
  "total": 142,
  "has_more": true
}
```

---

### POST /api/feed/:id/agree
Toggle agreement on a submission.
**Response 200:**
```json
{ "agreed": true, "new_count": 32 }
```
**Rules:** Cannot agree on own submission. Toggle: agree → disagree on second call.

---

## Recommendations

### GET /api/recommendations
Returns AI-personalised participation opportunities.
**Response 200:**
```json
{
  "recommendations": [
    {
      "opportunity": {
        "id": "uuid",
        "title": "Presupuesto Participativo 2026",
        "description": "Vota cómo se asignan €120,000...",
        "date_to": "2025-11-22T23:59:00Z",
        "location": "Online (5 minutos)",
        "organiser": "Rectorado",
        "url": "https://participa.deusto.es/..."
      },
      "relevance_score": 0.92,
      "reason": "Has señalado problemas de infraestructura dos veces — este voto asigna presupuesto directamente a mejoras del campus."
    }
  ],
  "cache_expires_at": "2025-11-03T22:00:00Z"
}
```

### POST /api/recommendations/:id/click
Records that user clicked on a recommendation.

---

## Statistics (Public)

### GET /api/stats
Public, unauthenticated. Returns aggregate statistics for home screen display.
**Response 200:**
```json
{
  "submissions_this_month": 142,
  "sla_compliance_rate_pct": 94,
  "resolved_this_month": 18,
  "active_opportunities": 3
}
```

---

## Admin Endpoints (require admin session)

### GET /api/admin/dashboard
Summary for admin home.
**Response:**
```json
{
  "pending_submissions": 12,
  "overdue_submissions": 1,
  "my_team_queue": 5,
  "sla_compliance_today_pct": 91,
  "top_themes_this_week": ["wifi","horarios","cafetería"]
}
```

---

### GET /api/admin/submissions
List all submissions with filters.
**Query params:** `status`, `category`, `team`, `overdue_only`, `sort`, `limit`, `offset`

---

### PATCH /api/admin/submissions/:id
Update submission status and routing.
**Request:**
```json
{
  "status": "in_review",
  "responsible_team": "IT Services Helpdesk",
  "sla_deadline": "2025-11-14T23:59:00Z",
  "internal_notes": "Hardware replacement ordered."
}
```

---

### POST /api/admin/submissions/:id/respond
Post a public response to a submission.
**Request:**
```json
{
  "response_text": "Hemos confirmado el problema...",
  "ai_draft_used": true,
  "new_status": "responded"
}
```

---

### POST /api/admin/submissions/:id/draft
Request AI draft for a response.
**Request:**
```json
{
  "action_status": "investigating",
  "known_context": "Hardware replacement ordered, ETA 3 weeks."
}
```
**Response:**
```json
{ "draft": "Hemos confirmado el problema de conectividad..." }
```

---

### POST /api/admin/opportunities
Create a new participation opportunity.
### PATCH /api/admin/opportunities/:id
Update an opportunity.
### DELETE /api/admin/opportunities/:id
Deactivate (soft delete) an opportunity.
