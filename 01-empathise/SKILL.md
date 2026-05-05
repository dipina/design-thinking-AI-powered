# SKILL: EmpathyMapper
**Stage:** 1 — Empathise
**Pipeline position:** First — reads raw interview data, produces empathy map

---

## Purpose

Transform raw interview transcripts from Deusto community members into a structured
empathy map, ranked pain points, and 3 user personas. This skill bridges field research
and problem definition by making emotional and behavioural patterns legible.

---

## How to invoke in Claude Code

Open this folder in Claude Code and say:

> "Run the EmpathyMapper skill on data/01-interviews.json and write the output to outputs/01-empathy-map.json"

Claude Code will:
1. Read this SKILL.md to understand the task
2. Load and parse data/01-interviews.json
3. Execute the analysis described below
4. Write structured JSON output to outputs/01-empathy-map.json
5. Print a brief summary to the terminal

---

## Input specification

**File:** `data/01-interviews.json`
**Format:** JSON array of interview objects, each containing:
- `id`, `pseudonym`, `role`, `age`, `years_at_deusto`
- `transcript`: object with keys matching questionnaire sections (B3, B4, etc.)

**Minimum viable input:** 3 interviews. Optimal: 5–12.

---

## Processing instructions

Read ALL transcripts fully before beginning analysis. Do not process one at a time.

### Step 1 — Emotional coding
For each transcript, identify:
- **Frustrations:** Things that cause friction, disappointment, or disengagement
- **Motivators:** Moments where the participant felt agency, pride, or connection
- **Behaviours:** What they actually do (not what they say they do)
- **Beliefs:** Mental models about how the university works or doesn't

### Step 2 — Cross-participant clustering
Group coded items across all participants. Find themes that appear in 2+ interviews.
Label each cluster with a short theme name (e.g., "opacity of decision-making").

### Step 3 — Empathy map
Produce a four-quadrant map covering ALL participants combined:
- **Says:** Direct quotes or paraphrased statements
- **Thinks:** Beliefs and mental models (often unstated)
- **Does:** Actual behaviours and workarounds
- **Feels:** Emotional undercurrents

### Step 4 — Pain point ranking
List the top 7 pain points ranked by:
1. Frequency (how many participants mentioned it)
2. Emotional intensity (how strongly they reacted)
Score each 1–10 on both dimensions. Include a combined score.

### Step 5 — Personas
Create exactly 3 personas that represent distinct participation archetypes found
in the data (not 1:1 with participants). Each persona must include:
- Name, age range, role
- A one-sentence "I want to..." goal
- A one-sentence "I'm frustrated by..." tension
- A representative quote (synthesised, not verbatim)
- Key digital behaviours
- Participation archetype label (e.g., "The Invisible Contributor")

---

## Output specification

Write to: `outputs/01-empathy-map.json`

```json
{
  "skill": "EmpathyMapper",
  "version": "1.0",
  "generated": "<ISO timestamp>",
  "source_interviews": <number>,
  "empathy_map": {
    "says": ["...", "..."],
    "thinks": ["...", "..."],
    "does": ["...", "..."],
    "feels": ["...", "..."]
  },
  "pain_points": [
    {
      "rank": 1,
      "theme": "...",
      "description": "...",
      "frequency_score": 8,
      "intensity_score": 9,
      "combined_score": 8.5,
      "participant_ids": ["P01", "P02"]
    }
  ],
  "personas": [
    {
      "name": "...",
      "archetype": "...",
      "age_range": "...",
      "role": "...",
      "goal": "I want to...",
      "tension": "I'm frustrated by...",
      "quote": "...",
      "digital_behaviours": ["...", "..."]
    }
  ],
  "key_insight": "One sentence capturing the most important finding across all interviews."
}
```

---

## Quality checks before writing output

- [ ] All 5 participants are represented in the analysis
- [ ] Empathy map quadrants each have at least 4 entries
- [ ] Pain points are ordered by combined_score descending
- [ ] Personas do NOT map 1:1 to individual participants
- [ ] Key insight is actionable and surprising (not obvious)
- [ ] No participant real names are included

---

## Prompt template for Claude Code

When Claude Code executes this skill, use this system framing:

```
You are an expert design researcher working on a university participation project.
Analyse the provided interview transcripts with rigour and empathy.
Your job is to surface hidden patterns — especially things participants feel but
don't say directly. Prioritise emotional truth over surface statements.
Output must be valid JSON matching the schema exactly.
Do not hallucinate quotes — only use or synthesise from actual transcript content.
```
