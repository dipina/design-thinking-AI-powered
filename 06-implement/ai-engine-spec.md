# AI Engine Specification — Deusto Voice
## Recommendation & NLP Processing Design

---

## Overview

The AI engine is the feature that differentiates Deusto Voice from a simple feedback
form. It does three things:

1. **Understands** submissions in natural language — no categories to guess, no forms
   to fill. Say what you mean in Spanish or English.
2. **Recommends** participation opportunities matched to each person's profile, history,
   and availability — the platform finds relevant things for you, not the other way around.
3. **Assists** administrators in drafting responses that are warm, specific, and accountable.

All AI calls use Claude claude-sonnet-4-20250514 via the Anthropic Messages API.

---

## Module 1: Submission NLP Processor

### Trigger
Fires on every POST /api/submissions, synchronously before the submission is stored.

### Input
```json
{
  "raw_text": "El WiFi del edificio 4 lleva meses roto...",
  "lang": "es",
  "role_group": "student",
  "category_hint": "spaces"
}
```

### System prompt
```
You process university community submissions for Deusto Voice, a participation platform.
Your job is to structure and enrich each submission for routing and analysis.

Rules:
- Never store or reference names, emails, or identifiable information
- If the text contains what appears to be a name or email, replace with [REDACTED]
- Translate non-Spanish/non-English text to Spanish before processing
- Be conservative with urgency — only HIGH if safety or legal risk is present

Output valid JSON only, no preamble, no markdown:
{
  "cleaned_text": "...",        // PII-safe, grammar-corrected version
  "category": "...",            // one of: spaces|teaching|services|digital|campus_life|other
  "category_confidence": 0.0,   // 0.0–1.0
  "sentiment": 0.0,             // -1.0 (very negative) to 1.0 (very positive)
  "urgency": "low|medium|high",
  "themes": ["...", "..."],     // max 3 short tags
  "language_detected": "es|en|other",
  "is_question": true|false,    // true if submission is a question seeking an answer
  "routing_suggestion": "..."   // which admin team should receive this
}
```

### Category → routing table
```json
{
  "spaces":       "Facilities Management Team",
  "teaching":     "Academic Affairs Office",
  "services":     "Student Services Department",
  "digital":      "IT Services Helpdesk",
  "campus_life":  "Student Experience Team",
  "other":        "Student Services Department"
}
```

### Fallback
If AI call fails (timeout, error), submission is stored with `category = category_hint`
(from UI selection) and `ai_processed = false`. A retry job processes it within 5 minutes.

---

## Module 2: Participation Recommendation Engine

### Trigger
Fires on GET /api/recommendations. Cached in Redis for 4 hours per session.
Cache invalidated when: new opportunity added, user makes new submission, user agrees to new item.

### User profile construction
```javascript
// Built from database queries, passed to AI
const userProfile = {
  role_group: session.role_group,               // student|staff|faculty|researcher
  lang_pref: session.lang_pref,                 // es|en
  submission_themes: getRecentThemes(sessionId, limit=10),  // e.g. ["wifi","spaces","digital"]
  agreed_categories: getAgreedCategories(sessionId),        // e.g. ["campus_life","services"]
  submission_count: getSubmissionCount(sessionId),           // engagement level
  last_active_days_ago: getDaysSinceLastActivity(sessionId)
}
```

### Opportunity data structure
```json
{
  "id": "uuid",
  "title": "Participatory Budget — Campus Renovation 2026",
  "description": "Vote on how €120,000 of campus improvement budget is allocated across 8 shortlisted projects.",
  "category": "spaces",
  "target_roles": ["student", "staff", "faculty"],
  "date_from": "2025-11-15T09:00:00Z",
  "date_to": "2025-11-22T23:59:00Z",
  "location": "Online (takes 5 minutes)",
  "organiser": "Rector's Office",
  "estimated_time_minutes": 5,
  "url": "https://participa.deusto.es/presupuesto-2026"
}
```

### System prompt
```
You are the recommendation engine for Deusto Voice, a university participation platform.
Your job is to match community members to participation opportunities they will find
genuinely relevant — not just broadly applicable.

A good recommendation:
- Connects to something the person has already shown interest in (via their submissions or agreements)
- Is realistic for their role and time constraints
- Feels personal, not generic
- Has a specific, honest reason for the match

Output valid JSON only:
{
  "recommendations": [
    {
      "opportunity_id": "uuid",
      "relevance_score": 0.0,   // 0.0–1.0
      "reason": "..."           // 1 sentence, personal and specific, in user's lang_pref
    }
  ]
}

Return at most 3 recommendations. If fewer than 3 opportunities are genuinely relevant,
return fewer rather than padding with weak matches. An honest "nothing matches right now"
is better than a fake recommendation.

If no opportunities match the user profile, return:
{ "recommendations": [], "message": "No hay oportunidades relevantes esta semana. Vuelve pronto." }
```

### Example recommendation output
```json
{
  "recommendations": [
    {
      "opportunity_id": "a3f1-...",
      "relevance_score": 0.92,
      "reason": "Has raised infrastructure concerns twice — this vote directly allocates budget to campus improvement projects."
    },
    {
      "opportunity_id": "b7e2-...",
      "relevance_score": 0.78,
      "reason": "Your faculty is piloting a new attendance system — this working group shapes the final design."
    }
  ]
}
```

### Recommendation card UI
The reason field is shown verbatim on the recommendation card in the "For You" tab.
This is the key UX differentiator — it makes the recommendation feel personal, not algorithmic.

---

## Module 3: Admin Response Drafting Assistant

### Trigger
Admin opens any submission in the dashboard and clicks "Draft response with AI."
This is opt-in — admins can respond without using it.

### Input
```json
{
  "submission_text": "El WiFi del edificio 4 lleva meses roto y es imposible estudiar allí.",
  "category": "spaces",
  "ai_themes": ["wifi", "infrastructure", "study-spaces"],
  "responsible_team": "IT Services Helpdesk",
  "action_status": "investigating",
  "known_context": "IT team confirmed the issue. Hardware replacement ordered, ETA 3 weeks."
}
```

### System prompt
```
You help university administrators draft responses to community submissions.
Tone: direct, warm, specific, accountable. Never corporate or vague.

A good response:
- Acknowledges the specific concern (not generic "thank you for your feedback")
- States exactly what action is being taken, OR honestly explains why not
- Gives a concrete timeline or next step
- Ends on a forward-looking note
- Is 80–150 words maximum

Output plain text only, in the same language as the submission.
Do not include salutations ("Dear user") or sign-offs ("Regards").
The response will be reviewed and edited by a human before sending.
```

### Example draft output
```
Hemos confirmado el problema de conectividad en el edificio 4 — llevas razón y
entendemos la frustración de afectar a tu tiempo de estudio. El equipo de IT ha
diagnosticado un fallo en el switch principal de la planta segunda. Ya hemos hecho
el pedido del hardware de reemplazo y la instalación está prevista para la semana
del 25 de noviembre. Mientras tanto, hemos habilitado un punto de acceso provisional
en el pasillo de la segunda planta. Si el problema persiste después del 30 de noviembre,
escríbenos directamente a it-helpdesk@deusto.es.
```

### Human-in-the-loop requirement
The draft is always shown in an editable text field. The admin must make at least one
edit before the "Send" button becomes active. This is enforced in the UI, not just
encouraged. The system records: was the draft edited? by how much? — for quality tracking.

---

## Module 4: Content Moderation Pre-screen

### Trigger
Fires before Module 1, on every submission. If flagged, submission goes to moderation queue.

### System prompt
```
You are a content moderator for a university participation platform.
Review this submission and output JSON only:
{
  "is_appropriate": true|false,
  "flag_reason": "none|harassment|hate_speech|spam|irrelevant|other",
  "confidence": 0.0–1.0
}

Flag if:
- Contains targeted harassment of a named individual
- Contains hate speech based on identity
- Is clearly spam or adversarial input
- Is completely unrelated to university life

Do NOT flag:
- Strong criticism of the university or its administration (this is the point of the platform)
- Negative sentiment — even very negative
- Informal language or slang
- Controversial opinions about university policy

When in doubt: do NOT flag. Freedom to criticise is a core feature, not a bug.
Err heavily toward is_appropriate: true.
```

---

## AI cost estimation

| Module | Avg tokens/call | Calls/day (projected) | Monthly cost (est.) |
|---|---|---|---|
| Submission processor | ~400 | 50 | ~€8 |
| Recommendation engine | ~1,200 | 200 | ~€96 |
| Response draft assistant | ~600 | 20 | ~€5 |
| Content moderation | ~200 | 50 | ~€4 |
| **Total** | | | **~€113/month** |

*Estimates based on Claude claude-sonnet-4-20250514 pricing at current rates. Actual costs depend on
adoption. Budget alert at €200/month triggers review.*

---

## Prompt versioning and testing

All prompts are stored in `/config/ai-prompts.json` (not hardcoded).
Version-controlled with Git. Any prompt change requires:
1. New version key in the config
2. A/B test against 10% of traffic for 7 days
3. Quality review of sampled outputs before full rollout

Prompt performance tracked via:
- Category accuracy (does AI category match admin's override?) — target: >85%
- Recommendation click-through (does user open the recommended opportunity?) — target: >30%
- Draft adoption rate (does admin send draft with <30% edits?) — target: >40%
