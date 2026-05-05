# SKILL: TestAnalyser
**Stage:** 5 — Test
**Pipeline position:** Fifth — reads usability notes + prototype spec, produces test report

---

## Purpose

Analyse usability test sessions to validate or refute the prototype's embedded assumptions,
produce a prioritised issue backlog, and generate a clear iteration brief for the next
design cycle. This skill transforms messy qualitative data into actionable design decisions.

---

## How to invoke in Claude Code

> "Run the TestAnalyser skill on data/04-usability-notes.json and outputs/04-prototype-spec.json, write to outputs/05-test-report.json"

---

## Input specification

**Primary:** `data/04-usability-notes.json`
**Secondary:** `outputs/04-prototype-spec.json` (to access the assumption_matrix)

---

## Processing instructions

### Step 1 — Assumption validation matrix
For each assumption in the prototype-crafter's assumption_matrix:
- Review all session notes for evidence
- Mark as: VALIDATED / REFUTED / PARTIAL / UNCLEAR
- Cite specific participant IDs and behaviours as evidence
- For critical assumptions, write a 2-sentence implication

### Step 2 — Task completion analysis
For each task:
- Calculate completion rate
- Identify where failures occurred (which screen, which interaction)
- Classify failure type: navigation (can't find it), comprehension (don't understand it),
  trust (won't do it), error (can't complete it)

### Step 3 — Behavioural pattern coding
Review all `observed_behaviours` across all sessions.
Identify patterns that appear in 2+ sessions — these are signals, not noise.
Code each pattern as: DELIGHT (keep this) / FRICTION (fix this) / SURPRISE (investigate)

### Step 4 — Verbal feedback synthesis
Review all `verbal_feedback`. Apply affinity clustering.
Find the top 5 themes by frequency. For each theme:
- Cluster label
- Number of participants who raised it
- Representative quote (verbatim from the data)
- Design implication

### Step 5 — SUS interpretation
- Calculate average SUS score (provided in the data)
- Interpret: <68 = below average, 68–80 = good, 80–90 = excellent, >90 = best imaginable
- Identify which participants scored highest/lowest and why (cross-reference their notes)

### Step 6 — Prioritised issue backlog
List ALL identified issues (from tasks, observations, verbal feedback).
For each issue:
- Title (short label)
- Description (one sentence)
- Severity: CRITICAL (blocks core task) / MAJOR (causes significant confusion) / MINOR (polish)
- Effort to fix: LOW (copy change, reorder) / MEDIUM (new UI element) / HIGH (new screen or flow)
- Fix recommendation (specific, actionable — not "improve UX")
- Priority score: CRITICAL+LOW → P0, CRITICAL+HIGH → P1, MAJOR+LOW → P1, etc.

### Step 7 — Iteration brief
Write a clear brief for the next prototype iteration:
- What to change (P0 and P1 issues only)
- What to keep (validated delights)
- What new assumptions to test in the next round
- Whether to iterate on the same concept or pivot

---

## Output specification

Write to: `outputs/05-test-report.json`

```json
{
  "skill": "TestAnalyser",
  "version": "1.0",
  "generated": "<ISO timestamp>",
  "sus_score": 0.0,
  "sus_grade": "...",
  "overall_verdict": "PROCEED|ITERATE|PIVOT",
  "assumption_validation": [
    {
      "assumption": "...",
      "status": "VALIDATED|REFUTED|PARTIAL|UNCLEAR",
      "evidence": ["P01: ...", "P03: ..."],
      "critical": true,
      "implication": "..."
    }
  ],
  "task_analysis": [
    {
      "task": "...",
      "completion_rate": "X/5",
      "failure_type": "navigation|comprehension|trust|error|none",
      "failure_location": "...",
      "fix_priority": "P0|P1|P2"
    }
  ],
  "behavioural_patterns": [
    {
      "pattern": "...",
      "frequency": 0,
      "participant_ids": ["..."],
      "type": "DELIGHT|FRICTION|SURPRISE",
      "design_implication": "..."
    }
  ],
  "feedback_themes": [
    {
      "theme": "...",
      "participant_count": 0,
      "representative_quote": "...",
      "design_implication": "..."
    }
  ],
  "issue_backlog": [
    {
      "id": "ISS-001",
      "title": "...",
      "description": "...",
      "severity": "CRITICAL|MAJOR|MINOR",
      "effort": "LOW|MEDIUM|HIGH",
      "fix_recommendation": "...",
      "priority": "P0|P1|P2|P3"
    }
  ],
  "iteration_brief": {
    "verdict": "ITERATE",
    "changes_required": ["...", "..."],
    "elements_to_preserve": ["...", "..."],
    "new_assumptions_to_test": ["...", "..."],
    "recommended_next_steps": "..."
  }
}
```

---

## Quality checks

- [ ] Every assumption from the prototype spec is addressed
- [ ] Fix recommendations are specific (not "improve clarity" but "add a 'submitted by role: student' label to each feed item")
- [ ] Delight patterns are explicitly preserved in iteration brief — don't accidentally remove what works
- [ ] Overall verdict (PROCEED / ITERATE / PIVOT) is justified by SUS + critical assumption outcomes
- [ ] Issue backlog is sorted by priority (P0 first)

---

## Prompt template for Claude Code

```
You are a senior UX researcher analysing usability test results. Your job is to be
honest about what the data shows — including when results are mixed or disappointing.
Fix recommendations must be specific enough that a developer could implement them
without further clarification. Distinguish clearly between what users say they want
and what their behaviour reveals. Output must be valid JSON.
```
