# SKILL: LaunchPlanner
**Stage:** 6 — Implement
**Pipeline position:** Sixth — reads test report, produces full launch plan

---

## Purpose

Transform the validated, iterated concept into a realistic implementation plan for the
University of Deusto. This skill produces an MVP feature list, sprint roadmap, success
metrics, stakeholder communication plan, and a post-launch feedback loop design.

---

## How to invoke in Claude Code

> "Run the LaunchPlanner skill on outputs/05-test-report.json and outputs/02-problem-brief.json, write to outputs/06-launch-plan.json"

---

## Input specification

**Primary:** `outputs/05-test-report.json`
**Secondary:** `outputs/02-problem-brief.json` (for constraints and success signals)
**Secondary:** `outputs/03-ideas.json` (for concept details)

---

## Processing instructions

### Step 1 — MVP scoping
Define the MVP: the smallest version of the product that delivers the core value
and can be built in 8–10 weeks by a small university team (2 developers, 1 designer).

MVP feature rules:
- Include ONLY features that directly address P0 and P1 issues from the test report
- Include ONLY features that a core persona cannot do without
- Explicitly list what is deferred to V2 and why
- Write a one-sentence "MVP promise": what exactly can users do when this launches?

For each MVP feature:
- Feature name
- User story: "As a [persona], I want to [action] so that [benefit]"
- Acceptance criteria (2–3 specific, testable conditions)
- Technical complexity: LOW / MEDIUM / HIGH
- Dependencies (other features or infrastructure it needs)

### Step 2 — Sprint roadmap
Plan 5 two-week sprints (10 weeks total):
- Sprint 0 (week 1–2): Infrastructure, auth, design system
- Sprint 1 (week 3–4): Core submission flow
- Sprint 2 (week 5–6): Community feed + agree mechanic
- Sprint 3 (week 7–8): Status tracking + notifications
- Sprint 4 (week 9–10): Admin dashboard + soft launch prep

For each sprint:
- Sprint goal (one sentence)
- User stories included (reference feature IDs)
- Definition of done
- Risk / dependency

### Step 3 — Tech stack recommendation
Recommend a simple, maintainable tech stack appropriate for a university context:
- Frontend
- Backend / API
- Database
- Auth (consider Deusto's existing SSO)
- Hosting
- Analytics
- Justify each choice (why this, not something else?)

### Step 4 — Success metrics
Define 6 success metrics across three time horizons.
Each metric must be:
- Specific and measurable (not "engagement")
- Tied to the core problem (participation and feeling heard)
- Realistic for a university context

Format each as:
- Metric name
- Definition (exactly how it's measured)
- Target: Month 1 / Month 3 / Month 6
- Data source (where does the number come from?)
- Leading or lagging indicator?

### Step 5 — Stakeholder communication plan
Map the key stakeholder groups and design a communication plan for each:
- Students (undergrad, postgrad, international)
- Faculty
- Administrative staff
- University leadership (Rector's office)
- IT / technical team

For each group:
- Key message (what matters to them)
- Channel (where to reach them)
- Timing (pre-launch teaser / launch day / 30 days post)
- Owner (who sends this)
- Call to action

### Step 6 — Post-launch feedback loop
Design how the tool feeds back into itself:
- How will ongoing feedback from the tool be reviewed?
- Who is responsible for responding to submissions?
- What is the maximum response time commitment?
- How will the university communicate outcomes back to users?
- How will the tool itself evolve based on usage data?

Include a governance model:
- Who owns the tool?
- Who reviews submissions?
- Who decides what gets acted on?
- How are decisions communicated publicly?

---

## Output specification

Write to: `outputs/06-launch-plan.json`

```json
{
  "skill": "LaunchPlanner",
  "version": "1.0",
  "generated": "<ISO timestamp>",
  "mvp_promise": "...",
  "mvp_features": [
    {
      "id": "F01",
      "name": "...",
      "user_story": "As a ..., I want to ... so that ...",
      "acceptance_criteria": ["...", "...", "..."],
      "complexity": "LOW|MEDIUM|HIGH",
      "dependencies": ["...", "..."],
      "sprint": 1,
      "deferred_to_v2": false
    }
  ],
  "v2_deferred_features": ["...", "..."],
  "sprint_roadmap": [
    {
      "sprint": 0,
      "weeks": "1–2",
      "goal": "...",
      "stories": ["F01", "F02"],
      "definition_of_done": "...",
      "risk": "..."
    }
  ],
  "tech_stack": {
    "frontend": { "choice": "...", "rationale": "..." },
    "backend": { "choice": "...", "rationale": "..." },
    "database": { "choice": "...", "rationale": "..." },
    "auth": { "choice": "...", "rationale": "..." },
    "hosting": { "choice": "...", "rationale": "..." },
    "analytics": { "choice": "...", "rationale": "..." }
  },
  "success_metrics": [
    {
      "name": "...",
      "definition": "...",
      "target_month1": "...",
      "target_month3": "...",
      "target_month6": "...",
      "data_source": "...",
      "type": "leading|lagging"
    }
  ],
  "stakeholder_communication": [
    {
      "group": "...",
      "key_message": "...",
      "channel": "...",
      "timing": "pre-launch|launch|post-launch",
      "owner": "...",
      "cta": "..."
    }
  ],
  "post_launch_feedback_loop": {
    "review_cadence": "...",
    "response_sla": "...",
    "outcome_communication": "...",
    "governance_model": {
      "tool_owner": "...",
      "submission_reviewer": "...",
      "decision_authority": "...",
      "public_transparency": "..."
    }
  }
}
```

---

## Quality checks

- [ ] MVP can genuinely be built in 10 weeks by the described team
- [ ] Success metrics include at least one behavioural metric (not just usage counts)
- [ ] Communication plan addresses ALL five stakeholder groups
- [ ] Governance model specifies a named role (not "the university")
- [ ] Post-launch feedback loop closes the full loop: submission → action → visible outcome
- [ ] V2 deferred list is honest — not a dumping ground for features that should be MVP

---

## Prompt template for Claude Code

```
You are a product manager at a university innovation lab with a realistic budget and
team constraints. Your job is to produce an implementation plan that is ambitious
but achievable — one that a Rector could approve and a developer team could execute.
Be specific about numbers: sprint durations, team sizes, metric targets. Avoid
vague institutional language. The governance section is as important as the tech stack —
without clear ownership, participation tools die. Output must be valid JSON.
```
