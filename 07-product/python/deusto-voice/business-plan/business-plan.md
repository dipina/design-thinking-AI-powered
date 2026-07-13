# Deusto Voice — Business Plan
### Sustainability plan for a Deusto IT Department innovation initiative

**Owner:** IT Innovation Team, Universidad de Deusto
**Companion file:** `Deusto-Voice-Business-Model-Canvas.pptx` (editable Business Model Canvas)
**Status:** Pilot proposal — v1.0

---

## 1. Executive summary

Deusto Voice is a participation platform that lets any member of the Deusto
community — student, faculty, staff, or researcher — submit ideas, problems,
or questions in free text, in Spanish or English, and get a routed,
AI-assisted, and ultimately *human* response within a guaranteed timeframe.
It was built as a demonstration project by the IT Department's innovation
team using Design Thinking methodology, and is now a working, deployable
reference implementation (see the repository root `README.md`).

This document proposes how Deusto Voice moves from a working prototype to a
**funded, sustained institutional service** — without needing external
investment to get started, and with a credible path to partially or fully
self-funding itself within 2–3 years.

The core argument: **the platform is cheap to run and expensive to ignore.**
Estimated operating cost at pilot scale is under €600/month, most of it
internal engineering time rather than cash outlay (see §5). The cost of *not*
having a structured listening channel — disengaged students, unresolved
facilities issues, slow-to-surface problems — is much harder to see on a
balance sheet, but shows up in satisfaction surveys, accreditation reviews,
and attrition.

---

## 2. The opportunity

Universities collect feedback constantly — surveys, suggestion boxes,
department emails, social media complaints — but rarely close the loop
visibly. People stop bothering to report things once they've learned nothing
happens. Deusto Voice is built around one governance principle carried
through every part of the technical design: **every submission gets a
public, tracked outcome, within 10 business days, or an honest explanation
of why not.**

Because Deusto's accounts already live in Google Workspace, sign-in is a
single click with no new credentials — removing the biggest friction point
of most feedback tools (see the Google SSO section of the main README).
Submitting is free text, in either official working language, so nobody
has to figure out the "right" category or form before writing.

---

## 3. Business Model Canvas — narrative detail

The editable canvas is in `Deusto-Voice-Business-Model-Canvas.pptx`; this
section expands on each block.

### 3.1 Customer segments
Five groups, each with a distinct relationship to the platform:
- **Students** (undergraduate, postgraduate, international) — the highest
  submission volume, mostly around spaces, services, and digital tools.
- **Faculty (PDI)** — teaching logistics, scheduling, classroom equipment.
- **Administrative & support staff (PAS)** — internal-facing infrastructure
  and process issues.
- **Researchers** — a smaller, often underserved segment (dedicated space,
  equipment, funding processes).
- **University leadership** — not a submitter, but a *consumer* of the
  aggregated, anonymised signal the platform produces: theme trends, SLA
  compliance, category volumes.

### 3.2 Value propositions
- A 10-business-day response commitment, the same governance rule
  documented in the platform's own launch plan.
- Free text in, structured and routed insight out — no forms to figure out.
- Full anonymity by architecture: the database never stores a name, email,
  or student ID (see `technical-spec.md §6` in the original spec and its
  Google SSO adaptation in the current build).
- A public decision trail: status, responsible team, and outcome are
  visible to the person who submitted, building trust over repeated use.
- Personalised recommendations that surface relevant participation
  opportunities (budget votes, working groups, surveys) instead of
  broadcasting them to everyone.

### 3.3 Channels
- The Deusto Voice PWA itself (installable on mobile, works offline for the
  shell).
- Google Workspace SSO — the same login students and staff already use
  daily.
- Campus communications: email footers, intranet banners, class
  announcements at the start of term.
- QR codes placed physically where problems are reported informally today
  (notice boards, cafeteria, library entrances).

### 3.4 Customer relationships
- Self-service and anonymous by default — no account management overhead.
- Human-in-the-loop on the admin side: AI drafts a response, but a person
  edits and sends it. This is enforced in the UI, not just policy (the send
  button stays disabled until the draft is edited).
- Trust is compounding: public stats (submissions, resolution rate, SLA
  compliance) are visible on the home screen from day one, so improvement is
  visible, not just promised.

### 3.5 Key activities
- Running and maintaining the platform (a small, well-scoped Node.js/
  Postgres/Redis stack — deliberately not over-engineered).
- Curating and versioning the AI prompts that drive categorisation,
  moderation, recommendations, and response drafting.
- Category-to-team routing governance: keeping the routing table
  (`category_routing`) aligned with how Deusto's departments are actually
  organised.
- Moderation oversight: the AI pre-screen is deliberately biased toward
  *not* flagging (criticism of the university is the point of the tool),
  which means a human occasionally needs to review edge cases.

### 3.6 Key resources
- The codebase itself and its anonymous-session privacy architecture — this
  is genuine intellectual property, reusable well beyond Deusto.
- Claude API access for the AI-assisted modules (optional — the platform
  runs on local heuristics with zero external AI dependency if needed,
  which matters both for cost and for data-residency conversations).
- IT department engineering time — the actual scarce resource.
- Institutional trust and the Deusto brand, which is what makes people
  believe a "10-day response" commitment is real.

### 3.7 Key partners
- **Deusto IT Department** — sponsor, operator, and technical owner.
- **Vice-rectorate for Students and Vice-rectorate for Digital
  Innovation** — governance sponsors, and the natural home for a future
  budget line.
- **Facilities Management, Student Services, Academic Affairs, IT
  Helpdesk** — the responsible teams the routing table already points to;
  each becomes a partner in maintaining SLA compliance for their category.
- **Deusto Emprende / Deustek** — the innovation programme this project
  originated from, and a natural channel for pitching it forward.
- **Anthropic** — API provider for the optional Claude-powered NLP layer.

---

## 4. Sustainability strategy — three phases

### Phase 1 — Internal pilot (Year 1)
**Funding source:** IT Department's own innovation/R&D budget.
**Scope:** Single campus (Bilbao), real Google Workspace SSO, soft-launched
to a subset of programmes or faculties rather than the whole university at
once.
**Goal:** Prove the operating model at low cost and low risk — target under
€200/month in direct infrastructure cost, absorbed entirely within existing
IT department spend. No new budget line is needed to *start*.
**Success criteria to move to Phase 2:**
- SLA compliance ≥ 85% (10-business-day response rate)
- At least 3 of the 5 customer segments actively submitting
- No security or privacy incident
- Qualitative buy-in from at least one Vice-rectorate

### Phase 2 — Institutional adoption (Year 2)
**Funding source:** A dedicated annual budget line, presented to and
approved by the Rector's office based on Phase 1 results.
**Scope:** Extended to all Deusto campuses (Bilbao, San Sebastián, Madrid),
formal governance backing, and public commitment to the SLA and
transparency pledge as an institutional policy, not just a feature.
**What the budget covers:** hosting at production scale, AI API costs
(which are usage-based and predictable — see §5), a fractional FTE for
platform maintenance and prompt curation, and periodic accessibility/security
review.

### Phase 3 — External sustainability (Year 3+)
Once Deusto Voice is running as a stable institutional service, three
additional revenue paths become realistic:

1. **White-label licensing to peer universities.** The platform's privacy
   architecture (anonymity by design, Google Workspace SSO, local-first AI
   with optional Claude upgrade) is generic enough to work at any
   institution using Google Workspace — which is most Spanish and many
   European universities. A modest annual licence fee plus implementation
   support is a realistic B2B2C model, with Deusto's IT department as the
   originating vendor.
2. **Grants.** Digital participation and civic-tech funding lines exist at
   the Basque Government, Spanish national, and EU level (e.g. digital
   transformation and citizen-participation calls). A working, deployed
   platform with real usage data is a much stronger grant application than
   a proposal.
3. **Premium analytics module.** Internal departments (Vice-rectorates,
   Faculties) could opt into a deeper analytics view — theme trends over
   time, cross-category correlation, satisfaction tracking — funded from
   departmental budgets rather than the core platform budget. This keeps
   the core submission/response experience free and simple for the
   community while creating an optional internal revenue stream.

None of these require the core promise to change: submissions stay
anonymous, responses stay human-reviewed, and the SLA commitment stays the
same regardless of which institution or department is paying for hosting.

---

## 5. Cost structure detail

Estimated monthly operating cost at pilot scale (Phase 1):

| Category | Estimate | Notes |
|---|---|---|
| Claude API (optional) | €110–200/month | Scales with submission/recommendation volume, not headcount. €0 if running on local heuristics only (`ANTHROPIC_API_KEY` unset). |
| EU cloud hosting | €25–50/month | Small VM class (e.g. Hetzner CX21-equivalent), matching the original technical spec's hosting recommendation. |
| Observability & analytics | €15–30/month | Self-hosted analytics + uptime monitoring; no per-seat SaaS cost. |
| Maintenance (IT dept time) | ~€400/month equivalent | Internal cost estimate, not a cash outlay — roughly 2–3 hours/week of engineering time at pilot scale. |
| **Total (cash)** | **~€150–280/month** | |
| **Total (cash + internal time value)** | **~€550–680/month** | |

Recommended budget alert threshold: 80% of the monthly AI API cap, per the
platform's own `ai-engine-spec.md` guidance — this is already wired into the
monitoring recommendations in the technical documentation.

As adoption grows into Phase 2 and 3, cost scales primarily with submission
and recommendation *volume*, not with the number of registered accounts —
someone who never submits anything costs nothing beyond the flat hosting
fee. This is a favourable cost curve for a university-wide rollout.

---

## 6. Key risks and mitigations

| Risk | Mitigation |
|---|---|
| Low initial adoption ("nobody knows it exists") | Phase 1 explicitly includes a communications plan (class announcements, QR codes, email footers) as a launch activity, not an afterthought. |
| Admin team can't keep up with SLA | AI response drafting cuts admin time per response significantly; routing table keeps volume distributed across the right teams instead of one inbox. |
| Trust breaks if responses feel robotic | Human-in-the-loop is enforced in the UI (the send button requires an edit), not just policy — this is a hard technical constraint, not a guideline. |
| Privacy concern from the community | Anonymity is architectural, not a policy promise — the database schema itself has no field capable of holding a name or email for community submissions. This is verifiable, not just claimed. |
| AI cost overrun | Usage-based, alerting at 80% of budget cap; local-heuristic fallback means the platform never has to stop functioning even if the AI budget is cut. |
| Vendor lock-in to Anthropic | The AI layer is abstracted behind a local/Claude switch already — the platform is fully functional without any external AI vendor. |

---

## 7. Success metrics (Phase 1 pilot)

Mirrors the technical launch plan's own governance principle — metrics need
to be specific, not "engagement":

| Metric | Target (Month 3) | Target (Month 6) | Source |
|---|---|---|---|
| SLA compliance rate | ≥ 80% | ≥ 90% | `submission_status` table |
| Submissions per month | 50+ | 120+ | `submissions` table |
| Categories with active routing | 6/6 | 6/6 | `category_routing` |
| Recommendation click-through | ≥ 20% | ≥ 30% | `recommendation_events` |
| AI draft adoption (admin sends with <30% edits) | ≥ 25% | ≥ 40% | `responses.ai_draft_edited_pct` |
| Monthly operating cost (cash) | < €250 | < €300 | Hosting + API invoices |

---

## 8. Roadmap summary

```
Year 1 ──────────────► Year 2 ──────────────► Year 3+
Internal pilot          Institutional adoption   External sustainability
IT dept budget          Dedicated budget line    Licensing + grants +
Bilbao only              All campuses              premium analytics
<€300/mo cash            Formal SLA policy         Self-sustaining
```

---

## 9. The ask

Four concrete next steps for the IT Department and university leadership,
matching the closing slide of the companion deck:

1. **Confirm pilot sponsorship** — IT Department innovation budget covers a
   90-day Bilbao pilot with real Google Workspace SSO.
2. **Run the pilot, publish the numbers** — track SLA compliance,
   participation, and cost per submission; publish results openly, matching
   the platform's own transparency principle.
3. **Present to leadership** — take pilot results to the Rector's office and
   relevant Vice-rectorates for a formal, recurring budget line.
4. **Explore partnerships** — approach peer universities and regional
   digital-innovation grant programmes once the platform has a track record
   to point to.
