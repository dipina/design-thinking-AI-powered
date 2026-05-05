# SKILL: ProblemFramer
**Stage:** 2 — Define
**Pipeline position:** Second — reads empathy map output, produces problem brief

---

## Purpose

Transform empathy map insights and personas into a sharp, actionable problem definition.
This skill produces the POV (Point of View) statement, HMW (How Might We) questions, and
a design brief that will direct the ideation stage.

---

## How to invoke in Claude Code

> "Run the ProblemFramer skill on outputs/01-empathy-map.json and write to outputs/02-problem-brief.json"

Claude Code will:
1. Read this SKILL.md
2. Load outputs/01-empathy-map.json
3. Produce problem framing artefacts
4. Write to outputs/02-problem-brief.json

---

## Input specification

**File:** `outputs/01-empathy-map.json`
**Required fields:** `personas`, `pain_points`, `empathy_map`, `key_insight`

---

## Processing instructions

### Step 1 — POV statements (one per persona)
For each persona from the empathy map output, write a POV statement following this
exact structure:

> [Persona name], a [role], needs to [core need] because [insight that reframes the problem].

Rules:
- The "need" must be a verb (to feel, to know, to express, to trust)
- The "because" must be an insight — an unexpected or non-obvious truth, not a
  restatement of the need
- Avoid technology references in the POV (e.g., don't say "needs an app")

### Step 2 — Select the primary POV
Choose the ONE POV that is:
- Most broadly applicable across personas
- Most emotionally resonant
- Most generative (opens up solution space)
Justify your choice in 2 sentences.

### Step 3 — HMW questions
Generate 10 HMW questions derived from the primary POV and pain points.
HMW questions must:
- Start with "How might we..."
- Be specific to Deusto context
- Range across a spectrum: some narrow and concrete, some wide and provocative
- Not imply a specific solution

Label each HMW with its scope:
- NARROW — tactical, immediately actionable
- MID — strategic, medium-term
- WIDE — systemic, culture-level

Select the TOP 3 HMWs for the next stage and explain why.

### Step 4 — Design brief
Produce a one-page design brief with:
- Challenge summary (3 sentences)
- Primary user (persona name + one-line description)
- Secondary users (other personas)
- Core need (the "needs to" from the primary POV)
- Key constraints (realistic constraints for Deusto: budget, tech, culture, time)
- Out of scope (things the tool will NOT try to do)
- Success signals (how we'll know it's working — behavioural, not metric-only)

### Step 5 — Assumption map
List 6–8 assumptions embedded in the problem definition that would need to be true
for this to be worth solving. Mark each as:
- VALIDATED — evidence from interviews
- UNVALIDATED — needs testing with users

---

## Output specification

Write to: `outputs/02-problem-brief.json`

```json
{
  "skill": "ProblemFramer",
  "version": "1.0",
  "generated": "<ISO timestamp>",
  "pov_statements": [
    {
      "persona": "...",
      "statement": "...",
      "primary": true
    }
  ],
  "primary_pov_rationale": "...",
  "hmw_questions": [
    {
      "question": "How might we...",
      "scope": "NARROW|MID|WIDE",
      "selected_for_ideation": true
    }
  ],
  "design_brief": {
    "challenge_summary": "...",
    "primary_user": "...",
    "secondary_users": ["...", "..."],
    "core_need": "...",
    "key_constraints": ["...", "..."],
    "out_of_scope": ["...", "..."],
    "success_signals": ["...", "..."]
  },
  "assumption_map": [
    {
      "assumption": "...",
      "status": "VALIDATED|UNVALIDATED",
      "evidence": "..."
    }
  ]
}
```

---

## Quality checks

- [ ] Each POV follows the [user] needs [verb] because [insight] structure exactly
- [ ] HMW questions do not contain solution words (app, platform, system, button)
- [ ] Design brief constraints are Deusto-specific, not generic
- [ ] At least 4 assumptions are UNVALIDATED (if all are validated, dig deeper)
- [ ] Out of scope list prevents scope creep in ideation

---

## Prompt template for Claude Code

```
You are a strategic design facilitator with expertise in problem framing for
civic and institutional contexts. Your job is to transform empathy research into
the sharpest possible problem definition — one that opens up creative solution
space without prescribing solutions. Be precise with the POV template structure.
HMW questions should feel slightly uncomfortable — they should push beyond the
obvious. Output must be valid JSON.
```
