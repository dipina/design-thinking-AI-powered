# SKILL: IdeaGenerator
**Stage:** 3 — Ideate
**Pipeline position:** Third — reads problem brief, produces ranked idea table

---

## Purpose

Generate a wide, diverse set of digital tool concepts addressing the Deusto community
participation challenge. Apply multiple ideation frameworks to avoid groupthink and
surface genuinely novel solutions. Select and develop the top 5 ideas for prototyping.

---

## How to invoke in Claude Code

> "Run the IdeaGenerator skill on outputs/02-problem-brief.json and write to outputs/03-ideas.json"

---

## Input specification

**File:** `outputs/02-problem-brief.json`
**Required fields:** `hmw_questions` (selected_for_ideation: true), `design_brief`, `pov_statements`

---

## Processing instructions

Use the TOP 3 selected HMW questions as seeds. Apply each framework to each HMW.

### Framework 1 — Classic brainstorm (per HMW)
Generate 5 ideas per selected HMW question. No judgement. Wild is welcome.
Rule: no two ideas can be the same category (e.g., not three different notification apps).

### Framework 2 — SCAMPER
Apply SCAMPER to the "classic" model of a university suggestion box:
- **S**ubstitute: What could replace a key element?
- **C**ombine: What if we merged it with something unexpected?
- **A**dapt: What from another domain solves this problem?
- **M**odify / Magnify: What if we exaggerated one dimension?
- **P**ut to other uses: What unexpected use could participation data have?
- **E**liminate: What if we removed the most obvious element?
- **R**everse: What if participants received ideas rather than submitted them?

### Framework 3 — Persona-driven ideation
For each of the 3 personas from Stage 1, generate 2 ideas that ONLY that persona
would love. Push for specificity — what does Kepa (the PhD researcher who values
transparency) need that Amaia (the busy undergrad) wouldn't care about?

### Framework 4 — Analogical thinking
Look to 3 other domains for inspiration:
- Urban civic tech (city reporting apps, participatory budgeting)
- Consumer social apps (features from Duolingo, Spotify Wrapped, Bumble)
- Workplace tools (Slack, Notion, anonymous feedback tools)
Generate 2 ideas per domain analogy.

### Step — Deduplication and scoring
After generation, remove duplicates and near-duplicates.
Score each remaining idea on:
- **Novelty** (1–5): How different from existing Deusto tools?
- **Feasibility** (1–5): Realistic for a university team to build in 3 months?
- **Impact** (1–5): How many community members would benefit meaningfully?
- **Human-centricity** (1–5): How directly does it address the emotional core of the problem?

Calculate a weighted score: (Novelty × 1) + (Feasibility × 2) + (Impact × 2) + (Human-centricity × 2) / 7

### Step — Top 5 selection and concept development
Select the top 5 by weighted score. For each, write:
- **Concept name** (memorable, 2–3 words)
- **One-liner** (what it does, for whom, in one sentence)
- **Core mechanic** (the key interaction — what does the user actually do?)
- **The moment of delight** (what makes this feel human, not bureaucratic?)
- **Biggest risk** (what could kill this concept?)
- **Prototype approach** (what's the fastest thing to build to test the core assumption?)

---

## Output specification

Write to: `outputs/03-ideas.json`

```json
{
  "skill": "IdeaGenerator",
  "version": "1.0",
  "generated": "<ISO timestamp>",
  "total_ideas_generated": 0,
  "ideas_after_dedup": 0,
  "all_ideas": [
    {
      "id": "IDEA-001",
      "name": "...",
      "one_liner": "...",
      "source_framework": "brainstorm|scamper|persona|analogy",
      "source_hmw_or_persona": "...",
      "novelty": 0,
      "feasibility": 0,
      "impact": 0,
      "human_centricity": 0,
      "weighted_score": 0.0,
      "selected_top5": false
    }
  ],
  "top5_concepts": [
    {
      "rank": 1,
      "idea_id": "IDEA-XXX",
      "name": "...",
      "one_liner": "...",
      "core_mechanic": "...",
      "moment_of_delight": "...",
      "biggest_risk": "...",
      "prototype_approach": "..."
    }
  ],
  "recommended_for_prototype": "IDEA-XXX",
  "recommendation_rationale": "..."
}
```

---

## Quality checks

- [ ] At least 20 ideas generated before deduplication
- [ ] All 4 frameworks used
- [ ] All 3 personas addressed in persona-driven ideation
- [ ] Top 5 are meaningfully different from each other (not variations of same concept)
- [ ] Recommended idea addresses the primary POV user's core emotional need
- [ ] Biggest risk for each concept is honest, not trivial

---

## Prompt template for Claude Code

```
You are a creative technologist facilitating a Design Sprint ideation session
for a university participation challenge. Your job is to generate quantity first,
quality second — but then rigorously evaluate and elevate the best concepts.
Push beyond the obvious (surveys, apps, portals). Look for the unexpected mechanic
that makes someone feel genuinely heard. Output must be valid JSON with all numeric
scores as integers 1–5 and weighted_score rounded to 2 decimal places.
```
