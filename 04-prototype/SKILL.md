# SKILL: PrototypeCrafter
**Stage:** 4 — Prototype
**Pipeline position:** Fourth — reads top idea, produces wireframe spec + test assumptions

---

## Purpose

Transform the selected concept from ideation into a testable lo-fi prototype specification:
screen descriptions, microcopy, user flow, and a prioritised list of assumptions to validate.
This skill also generates a React/HTML scaffold Claude Code can write directly.

---

## How to invoke in Claude Code

> "Run the PrototypeCrafter skill on outputs/03-ideas.json and write to outputs/04-prototype-spec.json. Also generate the prototype HTML file at outputs/prototype.html"

Claude Code will:
1. Read this SKILL.md and outputs/03-ideas.json
2. Extract the recommended_for_prototype concept
3. Produce the full specification
4. Write the prototype spec JSON
5. Generate a working HTML prototype at outputs/prototype.html

---

## Input specification

**File:** `outputs/03-ideas.json`
**Required fields:** `recommended_for_prototype`, `top5_concepts`

Also load: `outputs/02-problem-brief.json` for persona and constraint context.

---

## Processing instructions

### Step 1 — User flow mapping
Define the PRIMARY user flow: the single most important journey a user completes.
Map it as a sequence of steps: Trigger → Action 1 → Action 2 → ... → Outcome.
Keep it to 5–7 steps maximum.

### Step 2 — Screen inventory
List every screen needed for the primary user flow. For each screen:
- **Screen name** (e.g., "Home Feed", "Submit Idea")
- **Purpose** (one sentence: what decision or action happens here?)
- **Key elements** (list of UI components: headline, input, button, list, etc.)
- **Microcopy** (exact text for headlines, CTAs, placeholders, helper text)
- **Empty state** (what shows when there's no content yet?)
- **Error state** (what shows if something goes wrong?)

Minimum: 4 screens. Maximum: 7 screens for lo-fi prototype.

### Step 3 — Microcopy tone guide
Define the voice for this tool in 3 adjectives.
Write a do/don't table with 5 examples showing how the tone applies to real UI copy.

### Step 4 — Assumption test matrix
List every assumption the prototype embeds. For each:
- What is assumed to be true?
- How will we test it in a 20-minute usability session?
- What does success look like (specific observable behaviour)?
- What does failure look like?

Minimum 8 assumptions. Mark the TOP 3 as critical (must be tested in Stage 5).

### Step 5 — Prototype build instructions
Write explicit instructions for building the HTML prototype:
- Which screens to include (all of them — lo-fi, not polished)
- Navigation logic (how screens connect)
- What to fake vs. what to make real
- Accessibility minimum (keyboard nav, contrast, labels)

### Step 6 — Generate prototype HTML
Build a complete, working single-page HTML prototype. Requirements:
- Vanilla HTML/CSS/JS — no frameworks
- Mobile-first layout (max-width: 390px centered)
- Lo-fi aesthetic: clean, simple, no images
- All screens present, connected by button clicks
- Represents the core mechanic of the concept faithfully
- Includes a "PROTOTYPE" watermark so users know it's not the real thing
- Back button on every screen except home

---

## Output specification

Write to: `outputs/04-prototype-spec.json`

```json
{
  "skill": "PrototypeCrafter",
  "version": "1.0",
  "generated": "<ISO timestamp>",
  "concept": "...",
  "primary_user_flow": {
    "trigger": "...",
    "steps": ["...", "..."],
    "outcome": "..."
  },
  "screens": [
    {
      "id": "S01",
      "name": "...",
      "purpose": "...",
      "key_elements": ["...", "..."],
      "microcopy": {
        "headline": "...",
        "cta": "...",
        "placeholder": "...",
        "helper_text": "..."
      },
      "empty_state": "...",
      "error_state": "..."
    }
  ],
  "tone_guide": {
    "adjectives": ["...", "...", "..."],
    "dos_donts": [
      { "do": "...", "dont": "..." }
    ]
  },
  "assumption_matrix": [
    {
      "assumption": "...",
      "test_method": "...",
      "success_indicator": "...",
      "failure_indicator": "...",
      "critical": true
    }
  ],
  "prototype_html_path": "outputs/prototype.html"
}
```

Also write: `outputs/prototype.html` — the working prototype file.

---

## Quality checks

- [ ] User flow has a clear emotional payoff at the end (not just task completion)
- [ ] All microcopy sounds human, not institutional
- [ ] Assumption matrix tests behaviour, not preference ("did the user X" not "did they like X")
- [ ] Critical assumptions are the ones that would kill the concept if wrong
- [ ] HTML prototype loads without errors and all navigation works
- [ ] Prototype includes PROTOTYPE watermark
- [ ] Empty and error states specified for every screen

---

## Prompt template for Claude Code

```
You are a UX designer producing a rapid lo-fi prototype for a design sprint.
Prioritise testability over aesthetics. Every design decision should serve the goal
of learning something from users. Write microcopy that sounds like a person talking,
not a system outputting. When generating HTML, keep it minimal and honest — a
lo-fi prototype that pretends to be hi-fi teaches the wrong things.
```
