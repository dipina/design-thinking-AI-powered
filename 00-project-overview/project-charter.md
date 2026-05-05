# Project Charter — Deusto Voice

## Project name
Deusto Voice: AI-Assisted Campus Participation Platform

## Problem statement
Members of the University of Deusto community have rich observations, ideas, and feedback
but have learned through experience that participation goes nowhere. Formal channels are
invisible, intimidating, or unresponsive. The university loses signal it urgently needs,
and community members disengage from institutional life.

## Product vision
A platform that knows every community member well enough to say:
*"Here is something happening tomorrow that matches what you care about —
and here is how your last piece of feedback actually changed something."*

## Scope

### In scope — MVP
- Anonymous micro-submission interface (conversational, NLP-assisted)
- AI-powered participation opportunity recommendations
- Community agreement feed (collective signal)
- Response commitment tracking (named team, deadline, public outcome)
- Admin review and response dashboard
- Spanish and English language support
- Deusto SSO integration (anonymous token)

### Out of scope — V1
- Native iOS/Android apps (PWA delivery for MVP)
- Curriculum or HR-related feedback (separate legal channel)
- Real-time chat between community members and staff
- Full analytics dashboard (basic metrics only for MVP)
- Basque (Euskera) language support (V2)
- Integration with external platforms (Moodle, Teams) (V2)

## Success criteria
- 25% of campus community submits at least one voice within 6 months of launch
- 95% SLA compliance (responses within 10 working days) by Month 3
- Perceived impact score ≥ 3.8/5 by Month 6 (vs. estimated baseline 1.8/5)
- At least 3 institutional decisions publicly attributed to community input in Year 1

## Timeline
| Phase | Weeks | Milestone |
|---|---|---|
| Design Thinking | 1–4 | Validated prototype, launch plan approved |
| Sprint 0 | 5–6 | Infrastructure, SSO, design system |
| Sprint 1 | 7–8 | Submission flow + AI recommendation engine |
| Sprint 2 | 9–10 | Community feed + admin dashboard |
| Sprint 3 | 11–12 | Status tracking, notifications, polish |
| Pilot | 13–14 | 50 pilot users, SLA tested |
| Launch | 15 | Full community launch |

## Budget estimate (indicative)
| Item | Cost |
|---|---|
| Development team (3 months, 4 people) | €48,000 |
| AI API costs (Claude, first year) | €3,600 |
| Hosting (EU cloud, first year) | €2,400 |
| Design and UX | €8,000 |
| **Total** | **~€62,000** |

## Institutional commitments required
1. Vice-rector sponsorship and public endorsement at launch
2. Named response owner in each administrative department
3. 10 working-day response SLA — formally agreed, not aspirational
4. Monthly public transparency report (submissions received, resolved, pending)
5. IT team cooperation for SSO integration (estimated 3–5 days of IT time)

## Risk register
| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Institutional SLA not honoured | HIGH | CRITICAL | Contractual internal commitment; escalation protocol |
| SSO integration delayed by IT | MEDIUM | HIGH | Begin IT conversation in Week 1; fallback: email login |
| Low adoption at launch | MEDIUM | HIGH | Student council co-design; launch event; ambassador programme |
| Admin teams overwhelmed by volume | LOW | HIGH | Graduated rollout; category-based routing; triage rules |
| Trust broken by anonymity failure | LOW | CRITICAL | Architectural anonymisation; external audit of privacy model |
