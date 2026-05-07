# Deusto Voice
## AI-Assisted Campus Participation Platform
### Design Thinking Exercise — Complete Project Bundle

---

## What this project is

**Deusto Voice** is an AI-assisted campus participation platform for the University of Deusto
(Bilbao). It recommends relevant opportunities to engage, gathers feedback through natural
conversation, and helps every member of the community — students, faculty, staff, international
arrivals — discover ways to participate based on their interests, needs, and availability.

This bundle contains the **complete Design Thinking journey**: from raw empathy research through
to a deployable implementation specification, including all synthetic sample data, AI skill
files for Claude Code, generated stage outputs, and the product's full technical blueprint.

---

## The Product Vision

> *"What if the university knew you well enough to say: here is something happening tomorrow
> that matches exactly what you care about — and here is how your last piece of feedback
> actually changed something?"*

Deusto Voice does three things no current channel does:

1. **Recommends** — An AI engine matches community members to events, consultations,
   working groups, and feedback opportunities based on their profile, past behaviour,
   and stated interests. You don't have to know what's available; it finds you.

2. **Listens** — A conversational submission interface lets anyone share feedback,
   ideas, or concerns in natural language, in Spanish or English, anonymously if preferred.
   No forms. No categories to guess. Just say what's on your mind.

3. **Closes the loop** — Every submission enters a tracked workflow with a named
   responsible team and a committed response date. When something changes because of
   community input, the platform tells you — and shows what changed.

---

## How to navigate this bundle

```
deusto-voice/
│
├── README.md                         ← you are here
├── 00-project-overview/
│   └── project-charter.md            Vision, scope, team, timeline
│
├── 01-empathise/
│   ├── SKILL.md                      Claude Code skill: EmpathyMapper
│   ├── data/
│   │   ├── questionnaire.md          35-min interview guide (12 questions)
│   │   ├── interviews.json           5 synthetic interview transcripts
│   │   └── field-notes.md            Observational notes from campus visits
│   └── outputs/
│       └── empathy-map.json          ✅ Pre-generated: map, pain points, 3 personas
│
├── 02-define/
│   ├── SKILL.md                      Claude Code skill: ProblemFramer
│   └── outputs/
│       └── problem-brief.json        ✅ Pre-generated: 3 POVs, 10 HMWs, design brief
│
├── 03-ideate/
│   ├── SKILL.md                      Claude Code skill: IdeaGenerator
│   ├── data/
│   │   └── ideation-workshop.md      Facilitation guide for live workshop
│   └── outputs/
│       └── ideas.json                ✅ Pre-generated: 22 scored concepts, top 5 developed
│
├── 04-prototype/
│   ├── SKILL.md                      Claude Code skill: PrototypeCrafter
│   ├── prototype-v1.html             ✅ Lo-fi HTML prototype — open in browser now
│   ├── deusto-voice-demo.html        ✅ Full AI-powered demo (calls Claude API)
│   └── outputs/
│       └── prototype-spec.json       ✅ Pre-generated: 6 screens, microcopy, assumptions
│
├── 05-test/
│   ├── SKILL.md                      Claude Code skill: TestAnalyser
│   ├── data/
│   │   ├── usability-notes.json      5 synthetic test sessions + SUS scores
│   │   └── test-script-v2.md        Moderated test script for iteration 2
│   └── outputs/
│       └── test-report.json          ✅ Pre-generated: SUS 78.6, backlog, verdict ITERATE
│
├── 06-implement/
│   ├── SKILL.md                      Claude Code skill: LaunchPlanner
│   ├── technical-spec.md             Full platform architecture & AI design
│   ├── api-design.md                 REST API endpoints specification
│   ├── ai-engine-spec.md             Recommendation & NLP engine design
│   ├── database-schema.sql           PostgreSQL schema (anonymised by architecture)
│   ├── sprint-backlog.csv            32 Jira-ready sprint stories
│   └── outputs/
│       └── launch-plan.json          ✅ Pre-generated: 9 MVP features, roadmap, metrics
│
└── assets/
    ├── personas/
    │   ├── elena.md                  Full character sketch — The Silent Majority
    │   ├── marcos.md                 Full character sketch — The Informed Sceptic
    │   ├── sira.md                   Full character sketch — The Peripheral Insider
    │   └── persona-cards.html        ✅ Visual persona cards — open in browser
    └── wireframes/
        └── wireframe-annotations.md  Screen-by-screen design notes
```

> **✅ = Pre-generated outputs included.** Every stage has a ready-to-show output file.
> You can demonstrate the full pipeline in 45 minutes without running a single command,
> or re-generate any stage live in Claude Code to show the process in real time.

---

# FACILITATOR DEMO GUIDE
## Running a 45-Minute Design Thinking Demonstration

This section is written directly for the person standing in front of a room.
It tells you exactly what to open, what to say, what to show, and what to do
when something goes wrong. Follow it top to bottom.

---

## Before the Session — Setup Checklist (15 min before)

Run through this checklist alone before the audience arrives.

### Required
- [ ] This folder open in a terminal: `cd deusto-voice`
- [ ] A browser with three tabs pre-opened:
  - Tab 1: `04-prototype/prototype-v1.html` (the lo-fi prototype)
  - Tab 2: `04-prototype/deusto-voice-demo.html` (the AI demo)
  - Tab 3: `assets/personas/persona-cards.html` (the three personas)
- [ ] A text editor or JSON viewer open — VS Code recommended. Install the
  `Prettier` extension so JSON is auto-formatted and readable on a projector.
- [ ] Claude Code installed and working: `claude --version`
- [ ] Your Anthropic API key set: `export ANTHROPIC_API_KEY=sk-ant-...`
  Or entered in the demo HTML settings panel: Tab 2 → gear icon ⚙️

### Strongly recommended
- [ ] Screen resolution set to 1280×800 or higher — JSON needs horizontal space
- [ ] Terminal font size bumped up: `Ctrl+Shift++` in most terminals
- [ ] VS Code font size set to 16pt minimum for the audience to read
- [ ] Projector tested — colour contrast verified before anyone sits down
- [ ] Phone hotspot ready in case venue WiFi blocks `api.anthropic.com`

### Nice to have
- [ ] Printed persona cards at each table (print `assets/personas/` markdown files)
- [ ] Sticky notes and markers if you want to run the live Stage 3 brainstorm
- [ ] A visible countdown timer (browser tab or phone)

---

## The Demo in 45 Minutes — Step by Step

The demo has two modes you can mix freely depending on audience and time:

**[SHOW]** Open a pre-generated output file and walk through it.
Zero wait time. Ideal for non-technical audiences or tight schedules.

**[LIVE]** Run a Claude Code command and watch it generate output in real time.
Adds ~60–90 seconds per stage. Ideal for technical audiences who want to
see the AI working, not just the result.

Each stage below covers both. Choose your mode per stage or per audience.

---

### INTRO — 2 minutes

Open a terminal. Do not type anything yet. Say:

> "Design Thinking in six stages typically takes four to eight weeks.
> Today we're going to do all six — with real data, real outputs, and a working
> prototype — in 45 minutes. The AI handles synthesis and structure.
> We handle the decisions. Let's go."

Open `00-project-overview/project-charter.md` and show the Problem Statement
section for 30 seconds. Read aloud:

> "Members of the Deusto community have rich observations and ideas but have learned
> through experience that participation goes nowhere. We need a lightweight digital
> tool where the loop actually closes."

Close the charter. Open your terminal. You are ready.

---

### STAGE 1 — EMPATHISE · 7 minutes

**Demonstrating:** Raw interviews → empathy map → three personas

#### Step 1a — Show the input (1 min)

```bash
cat 01-empathise/data/interviews.json | python3 -m json.tool | head -60
```

Point out the structure. Say:

> "Five interviews. Amaia is a 21-year-old undergraduate who commutes 40 minutes
> every day. Kepa is a PhD researcher who literally studies participation systems
> for a living. Nora is a German master's student in her first semester who can't
> find the right channel to raise anything. Synthetic, but emotionally honest —
> modelled on real patterns."

Open `01-empathise/data/interviews.json` in VS Code and search for `"B5"` — the question
about what stops participants from engaging. Read Amaia's answer aloud:

> "Mostly I just don't know where to go. Like, I have ideas — small things, about the
> canteen, about the wifi in building 4 — but I wouldn't know who to tell. And even
> if I did find the right person, I'd worry nothing would happen. So what's the point?"

Pause. Let that land.

#### Step 1b — Show or generate the output (2 min)

**[SHOW]** Open `01-empathise/outputs/empathy-map.json` in VS Code.

Navigate to `key_insight` and read it aloud:

> "Deusto community members are not apathetic — they have rich observations and ideas —
> but they have learned through experience that participation goes nowhere, so they
> conserve energy and disengage rather than repeatedly invest in a system that never responds."

Then navigate to `pain_points[0]`:

> "Pain point number one, score 9.5 out of 10: 'The loop never closes.'
> Mentioned by all five participants. Highest emotional intensity in the dataset."

Show `personas` — point to the three archetypes:
Elena · The Silent Majority / Marcos · The Informed Sceptic / Sira · The Peripheral Insider

Switch to Tab 3 (persona-cards.html) and let the audience see the visual cards for 30 seconds.

**[LIVE]** Instead of the file, run:

```bash
claude "Read 01-empathise/SKILL.md carefully. Then analyse all 5 interviews in
01-empathise/data/interviews.json and the field notes in 01-empathise/data/field-notes.md.
Produce the empathy map output following the exact JSON schema in the SKILL.md.
Write to 01-empathise/outputs/empathy-map.json. Print a 3-line summary when done."
```

While it runs (~60 seconds), explain what is happening:

> "It's reading all five transcripts simultaneously, coding emotional themes,
> clustering them across participants, and synthesising three personas that are
> composites — not one-to-one with individual interviewees."

#### Step 1c — Facilitator question (1 min)

> "Which of the three personas do you recognise most from your own experience at Deusto?
> Raise your hand if you've ever been Elena — you had something to say, said nothing,
> because you assumed it wouldn't matter anyway."

Most hands go up. That's the point.

---

### STAGE 2 — DEFINE · 7 minutes

**Demonstrating:** Empathy map → POV statement → 10 HMW questions → design brief

#### Step 2a — Show the data flow (30 sec)

```bash
echo "Stage 2 reads:" && ls 01-empathise/outputs/
echo "Stage 2 writes:" && ls 02-define/outputs/
```

> "Every stage's output is the next stage's input. Nothing is copied manually.
> The context flows through the pipeline."

#### Step 2b — Show or generate the output (3 min)

**[SHOW]** Open `02-define/outputs/problem-brief.json` in VS Code.

Find the primary POV (`"primary": true`) and read it:

> "Marcos, a researcher who understands participation systems academically, needs to see
> genuine accountability for the ideas he raises because without visible follow-through,
> each act of participation erodes trust rather than building it."

Say:

> "Notice what this statement does NOT say: it doesn't say 'needs an app' or 'needs
> a form.' It says 'needs to see genuine accountability.' The technology is not in
> the problem statement. That's Design Thinking discipline."

Show the three selected HMW questions (`"selected_for_ideation": true`):

```
"How might we make every submission feel like the start of a conversation, not the end?"
"How might we make the cost of participating lower than the cost of staying silent?"
"How might we turn collective frustrations into visible evidence the university must respond to?"
```

Point to the `scope` field — NARROW / MID / WIDE. Say:

> "A good HMW is a door, not a solution. 'How might we build an app' is not a HMW —
> it's already an answer. These three open solution space without prescribing
> what goes in it."

Navigate to `assumption_map`. Point to the UNVALIDATED entries:

> "Five of eight assumptions are still unvalidated. That's healthy — it means
> we know exactly what we don't know yet."

**[LIVE]**

```bash
claude "Read 02-define/SKILL.md. Load 01-empathise/outputs/empathy-map.json.
Generate 3 POV statements (one per persona), select the primary POV with justification,
generate 10 HMW questions with scope labels, select the top 3 for ideation,
write the design brief, and map 8 assumptions with VALIDATED/UNVALIDATED status.
Write to 02-define/outputs/problem-brief.json. Print the primary POV and the
3 selected HMWs to the terminal."
```

#### Step 2c — Facilitator challenge (1 min)

> "The AI chose Marcos as the primary persona — the most demanding, most sceptical user.
> Does anyone want to argue for Elena or Sira instead? Thirty seconds."

Let one or two people respond. Then:

> "The AI's logic: if the tool satisfies Marcos, it satisfies everyone less demanding.
> Designing for the hardest critic produces the most robust solution. You can override
> it — but you need a reason."

---

### STAGE 3 — IDEATE · 7 minutes

**Demonstrating:** 3 HMWs → 27 ideas generated → 22 after deduplication → top 5 scored concepts

#### Step 3a — Quick live exercise (2 min, optional)

Hand out sticky notes and say:

> "Ninety seconds. One idea per note for this HMW: 'How might we make the cost of
> participating lower than the cost of staying silent?' No filters. Wild is welcome."

Collect 5–8 notes. Read them aloud. Say:

> "Good. Now watch what the AI generates from the same seed — and from two other
> HMWs simultaneously, using four different creative frameworks."

#### Step 3b — Show or generate the output (3 min)

**[SHOW]** Open `03-ideate/outputs/ideas.json` in VS Code.

Show `total_ideas_generated: 27` and `ideas_after_dedup: 22`.

Scroll through `all_ideas` — point to the `source_framework` field cycling through
`brainstorm`, `scamper`, `persona`, `analogy`.

Navigate to `top5_concepts`. Read the top three:

```
#1  Voz Deusto        4.57/5.00
    "Anonymous micro-submission in under 60 seconds + community signal + guaranteed response"

#2  Acuerdo           4.14/5.00
    "Community feed where the most-agreed issues automatically escalate to review"

#3  Pregunta al Rector  4.14/5.00
    "The university publishes draft decisions for community reaction before finalising them"
```

Point to `recommended_for_prototype: "IDEA-001"` and read the rationale.

Then show a full concept card — scroll to `top5_concepts[0]` and read `biggest_risk`:

> "The university fails to honour the response SLA, breaking trust faster than no tool
> at all. Institutional commitment to the governance model is the critical dependency."

Say:

> "The AI just identified the risk that will kill this project if not addressed.
> Not a technical risk. A human one."

**[LIVE]**

```bash
claude "Read 03-ideate/SKILL.md. Load 02-define/outputs/problem-brief.json.
Generate ideas using all 4 frameworks: brainstorm (5 per HMW), SCAMPER applied to a
university suggestion box, persona-driven ideation (2 ideas per persona),
and analogical thinking from 3 domains. Score all ideas on novelty, feasibility,
impact, and human-centricity. Develop the top 5 fully.
Write to 03-ideate/outputs/ideas.json. Print the top 5 names and scores to terminal."
```

#### Step 3c — The override moment (30 sec)

> "The score is a recommendation, not a decision. If your team felt strongly about
> idea #3 — the reverse participation model — you could argue for it.
> The decision is yours."

---

### STAGE 4 — PROTOTYPE · 7 minutes

**Demonstrating:** Winning concept → 6-screen spec → working HTML prototype → live AI demo

#### Step 4a — Show the spec (1 min)

**[SHOW]** Open `04-prototype/outputs/prototype-spec.json` in VS Code.

Navigate to `primary_user_flow` and read it:

> "Trigger: a student notices the wifi is broken in building 4 — again.
> Steps: opens Voz Deusto, taps 'Raise your voice', selects a category, types one sentence, submits.
> Outcome: 'You're not alone — 23 people raised infrastructure issues this month.
> You'll hear back by [date].'"

Navigate to `assumption_matrix`. Point to the 3 critical ones:

```
1. Users complete the submission flow in under 60 seconds
2. The community signal increases perceived worth of submitting
3. The anonymity badge is sufficient to make users trust the system
```

> "These are the three things that would kill the concept if wrong.
> Everything else in the prototype is secondary to testing these."

#### Step 4b — Open the prototype (2 min)

Switch to Tab 1 (`prototype-v1.html`). Walk through it live:

1. Home screen — point to the community stat and trust bar
2. Tap "Raise your voice" → category selector
3. Select "Espacios e Infraestructura" → form screen
4. Type: *"El WiFi del edificio 4 lleva meses sin funcionar"*
5. Tap "Enviar" → confirmation screen
6. Read aloud: *"You're not alone — 23 people raised infrastructure issues this month."*
7. Switch to Community Feed → tap "Acuerdo" on two cards

> "Every word of microcopy came from the PrototypeCrafter skill. The AI wrote
> 'Tu voz importa aquí' not 'Submit your feedback' — because the skill's prompt
> said to sound like a person, not a system."

#### Step 4c — Open the AI demo (2 min)

Switch to Tab 2 (`deusto-voice-demo.html`).

With API key configured, submit a real piece of feedback:

1. Tap "Eleva tu voz" → select a category
2. Type: *"La información de matrícula para estudiantes internacionales sólo está
   en español y genera errores durante el proceso de inscripción"*
3. Watch "La IA está analizando tu voz..." — point out the live processing
4. Show confirmation → point to the AI analysis box with themes and urgency
5. Tap "Ver recomendaciones para ti" → show the personalised recommendations

> "That reason field — 'You've raised infrastructure concerns twice, this vote allocates
> budget directly to campus improvements' — is generated live. It's not a template.
> It's specific to this user's history in the platform."

**[LIVE]** To generate the prototype spec live instead:

```bash
claude "Read 04-prototype/SKILL.md. Load 03-ideate/outputs/ideas.json and
02-define/outputs/problem-brief.json. Generate the full prototype specification
for the recommended concept. Write to 04-prototype/outputs/prototype-spec.json.
Then generate a working mobile HTML prototype at 04-prototype/prototype-v1.html.
Print the screen list and the 3 critical assumptions to terminal."
```

---

### STAGE 5 — TEST · 6 minutes

**Demonstrating:** 5 usability sessions → validated/refuted assumptions → prioritised backlog → ITERATE verdict

#### Step 5a — Show the test input (1 min)

```bash
python3 -c "
import json
d = json.load(open('05-test/data/usability-notes.json'))
print('Sessions:', len(d['sessions']))
print('SUS scores:', d['sus_scores'])
print('SUS average:', d['sus_average'])
print()
print('Task completion:')
for k, v in d['task_completion_rates'].items():
    print(' ', k[:55], '->', v)
"
```

> "These five SUS scores tell a story. Nora scored 90 — she found the flow intuitive.
> Leire scored 68 — she couldn't find the agreement counter and misread 'In Review'
> as 'Rejected.' Same prototype. Very different experiences."

#### Step 5b — Show or generate the output (3 min)

**[SHOW]** Open `05-test/outputs/test-report.json` in VS Code.

Show `overall_verdict: "ITERATE"`.

Navigate to `assumption_validation` and find the REFUTED assumption:

```bash
python3 -c "
import json
d = json.load(open('05-test/outputs/test-report.json'))
refuted = [a for a in d['assumption_validation'] if a['status'] == 'REFUTED']
for a in refuted:
    print('REFUTED:', a['assumption'])
    print('Evidence:')
    for e in a['evidence']:
        print(' -', e)
    print()
"
```

Read the anonymity assumption evidence aloud:

> "Three out of five participants didn't trust the badge. They wanted to verify
> the anonymity promise architecturally. A badge says 'trust me.'
> An explainer says 'here's how it works.' In a context where speaking up
> has social consequences, these are completely different things."

Show the P0 issue backlog:

```bash
python3 -c "
import json
d = json.load(open('05-test/outputs/test-report.json'))
p0 = [i for i in d['issue_backlog'] if i['priority'] == 'P0']
for i in p0:
    print()
    print('[P0]', i['title'])
    print('  Severity:', i['severity'], '| Effort:', i['effort'])
    print('  Fix:', i['fix_recommendation'])
"
```

Read the two P0 fixes. Then navigate to `iteration_brief.elements_to_preserve`:

```bash
python3 -c "
import json
d = json.load(open('05-test/outputs/test-report.json'))
print('PRESERVE:')
for e in d['iteration_brief']['elements_to_preserve']:
    print(' -', e)
"
```

> "The Acuerdo mechanic: three participants tapped it without being asked.
> The response commitment date: identified as the single most trust-building element
> by two participants independently. These stay exactly as they are."

**[LIVE]**

```bash
claude "Read 05-test/SKILL.md. Load 05-test/data/usability-notes.json and
04-prototype/outputs/prototype-spec.json. Analyse all 5 test sessions.
For each assumption from the prototype spec, mark it VALIDATED, REFUTED, PARTIAL,
or UNCLEAR with evidence. Produce a prioritised issue backlog with specific fix
recommendations. Write to 05-test/outputs/test-report.json.
Print the verdict, SUS score, and all P0 issues to terminal."
```

#### Step 5c — The honest moment (1 min)

> "Who in here has run a usability test and discovered that your favourite design
> decision was wrong? And then changed it?"

Pause.

> "That's what Stage 5 is for. Not to confirm what you already believe —
> to find out what you got wrong while it's still cheap to fix."

---

### STAGE 6 — IMPLEMENT · 6 minutes

**Demonstrating:** Test report → MVP definition → sprint roadmap → tech stack → metrics → governance

#### Step 6a — Show or generate the output (4 min)

**[SHOW]** Open `06-implement/outputs/launch-plan.json` in VS Code.

Navigate to `mvp_promise` and read it:

> "Any member of the Deusto community can anonymously raise a concern or idea from
> their phone in under 60 seconds, see how many others share it, and receive a guaranteed
> response from the responsible team within 10 working days."

> "One sentence. That's the MVP promise. If you can't describe your MVP in one sentence,
> you don't have an MVP — you have a wishlist."

Show the sprint roadmap:

```bash
python3 -c "
import json
d = json.load(open('06-implement/outputs/launch-plan.json'))
for s in d['sprint_roadmap']:
    print(f'Sprint {s[\"sprint\"]} (weeks {s[\"weeks\"]}): {s[\"goal\"]}')
    print(f'  Risk: {s[\"risk\"]}')
    print()
"
```

Point to Sprint 0's risk: "SSO integration requires IT team cooperation — begin Week 1."

> "The highest project risk is not technical. It's institutional. The AI flagged it."

Show the tech stack rationale:

```bash
python3 -c "
import json
d = json.load(open('06-implement/outputs/launch-plan.json'))
for k, v in d['tech_stack'].items():
    print(f'{k.upper()}: {v[\"choice\"]}')
    print(f'  Why: {v[\"rationale\"]}')
    print()
"
```

Show the governance model:

```bash
python3 -c "
import json
d = json.load(open('06-implement/outputs/launch-plan.json'))
g = d['post_launch_feedback_loop']['governance_model']
for k, v in g.items():
    print(k+':', v[:100])
"
```

Read `public_transparency`:

> "The university commits to never silently closing an issue — every submission receives
> a substantive response, even if the answer is 'not now, and here's why.'
> That sentence is more important than any line of code in this project."

Show the sprint backlog:

```bash
head -4 06-implement/sprint-backlog.csv && echo "..." && wc -l 06-implement/sprint-backlog.csv
```

> "32 Jira-ready stories with story points and acceptance criteria. Into your project
> management tool on Monday morning."

Show the database schema header:

```bash
head -25 06-implement/database-schema.sql
```

> "The comment at the top: 'All tables designed for anonymity-by-architecture.
> No PII is stored anywhere in this schema.' That's not a setting — it's a structural guarantee."

**[LIVE]**

```bash
claude "Read 06-implement/SKILL.md. Load 05-test/outputs/test-report.json,
02-define/outputs/problem-brief.json, and 03-ideate/outputs/ideas.json.
Generate the full launch plan: 9 MVP features with user stories and acceptance criteria,
5-sprint roadmap with risks, tech stack with rationale for each choice,
6 success metrics with Month 1/3/6 targets, stakeholder communication plan,
and governance model with named roles. Write to 06-implement/outputs/launch-plan.json.
Print the MVP promise and all sprint goals to terminal."
```

#### Step 6b — The governance challenge (1 min)

> "Who in this room has the authority to commit the University of Deusto to a
> 10-working-day response SLA? Publicly. With consequences if it's missed."

If no hands:

> "Then that's your first action item before any code is written. Technology without
> institutional commitment is participation theatre. Deusto Voice will fail or succeed
> on that answer — not on the sprint plan."

---

### CLOSING — 2 minutes

Run the full pipeline summary to show all six outputs at once:

```bash
echo "========================================" && \
echo "  DEUSTO VOICE — PIPELINE SUMMARY" && \
echo "========================================" && echo "" && \
echo "STAGE 1 — EMPATHISE" && \
python3 -c "
import json
d = json.load(open('01-empathise/outputs/empathy-map.json'))
print('  Key insight:', d['key_insight'][:90]+'...')
print('  Pain points:', len(d['pain_points']), '| Top score:', d['pain_points'][0]['combined_score'])
print('  Personas:', ', '.join(p['name']+' ('+p['archetype']+')' for p in d['personas']))
" && echo "" && \
echo "STAGE 2 — DEFINE" && \
python3 -c "
import json
d = json.load(open('02-define/outputs/problem-brief.json'))
pov = next(p for p in d['pov_statements'] if p['primary'])
print('  Primary POV:', pov['statement'][:90]+'...')
selected = [q['question'] for q in d['hmw_questions'] if q['selected_for_ideation']]
print('  HMWs selected:', len(selected))
print('  Unvalidated assumptions:', sum(1 for a in d['assumption_map'] if a['status']=='UNVALIDATED'))
" && echo "" && \
echo "STAGE 3 — IDEATE" && \
python3 -c "
import json
d = json.load(open('03-ideate/outputs/ideas.json'))
print('  Ideas generated:', d['total_ideas_generated'], '→ after dedup:', d['ideas_after_dedup'])
print('  Recommended:', d['recommended_for_prototype'])
for c in d['top5_concepts']:
    print(f'  #{c[\"rank\"]} {c[\"name\"]}')
" && echo "" && \
echo "STAGE 4 — PROTOTYPE" && \
python3 -c "
import json
d = json.load(open('04-prototype/outputs/prototype-spec.json'))
print('  Concept:', d['concept'])
print('  Screens:', ', '.join(s['name'] for s in d['screens']))
print('  Critical assumptions to test:', sum(1 for a in d['assumption_matrix'] if a['critical']))
" && echo "" && \
echo "STAGE 5 — TEST" && \
python3 -c "
import json
d = json.load(open('05-test/outputs/test-report.json'))
print('  SUS score:', d['sus_score'], '—', d['sus_grade'][:50])
print('  Verdict:', d['overall_verdict'])
val = sum(1 for a in d['assumption_validation'] if a['status']=='VALIDATED')
ref = sum(1 for a in d['assumption_validation'] if a['status']=='REFUTED')
print(f'  Assumptions: {val} validated, {ref} refuted')
p0 = [i['title'][:45] for i in d['issue_backlog'] if i['priority']=='P0']
print('  P0 issues:', ' | '.join(p0))
" && echo "" && \
echo "STAGE 6 — IMPLEMENT" && \
python3 -c "
import json
d = json.load(open('06-implement/outputs/launch-plan.json'))
print('  MVP promise:', d['mvp_promise'][:90]+'...')
print('  MVP features:', len(d['mvp_features']), '| Sprints:', len(d['sprint_roadmap']), '| Metrics:', len(d['success_metrics']))
print('  V2 deferred:', len(d['v2_deferred_features']), 'features')
" && echo "" && \
echo "========================================"
```

Then say:

> "Six stages. Six JSON files. Each one is the input to the next.
> The AI generated the synthesis. You generated the decisions.
> Everything you see here is ready to hand to a developer team on Monday."

Close with the room question:

> "One thing the AI did faster today that you couldn't have done in 45 minutes without it.
> And one thing — honestly — that you, the human in this room, did better than any AI
> will do tomorrow. Go."

---

## Running the Full Pipeline with One Command

To re-generate all six outputs from scratch in a single Claude Code session:

```bash
claude "Run the complete Deusto Voice Design Thinking pipeline from scratch.

For each stage, in order:
1. Read the SKILL.md file in that stage's folder
2. Load the required input data
3. Execute the analysis exactly per the skill's processing instructions
4. Write the output JSON to the stage's outputs/ folder
5. Print: STAGE N — [name] — DONE · [key metric]

Stages:
  Stage 1: 01-empathise/SKILL.md reads 01-empathise/data/interviews.json
           → 01-empathise/outputs/empathy-map.json
  Stage 2: 02-define/SKILL.md reads 01-empathise/outputs/empathy-map.json
           → 02-define/outputs/problem-brief.json
  Stage 3: 03-ideate/SKILL.md reads 02-define/outputs/problem-brief.json
           → 03-ideate/outputs/ideas.json
  Stage 4: 04-prototype/SKILL.md reads 03-ideate/outputs/ideas.json
           → 04-prototype/outputs/prototype-spec.json + 04-prototype/prototype-v1.html
  Stage 5: 05-test/SKILL.md reads 05-test/data/usability-notes.json
           + 04-prototype/outputs/prototype-spec.json
           → 05-test/outputs/test-report.json
  Stage 6: 06-implement/SKILL.md reads 05-test/outputs/test-report.json
           → 06-implement/outputs/launch-plan.json

After all stages complete, print the full pipeline summary."
```

Expected runtime: 8–14 minutes. All output files will be overwritten with freshly
generated versions. The pre-generated outputs are committed to the repo as your
safety net.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `claude: command not found` | `npm install -g @anthropic-ai/claude-code` then restart terminal |
| `API key not set` | `export ANTHROPIC_API_KEY=sk-ant-...` |
| JSON hard to read on projector | `python3 -m json.tool FILE.json \| less -R` |
| AI demo shows no analysis | Tab 2 → gear icon ⚙️ → paste API key → Save |
| A stage output is missing | Re-run just that stage (see individual stage [LIVE] commands) |
| Prototype doesn't render | Open in Chrome or Firefox — not Safari |
| Want real interview data | Replace `01-empathise/data/interviews.json` keeping the same JSON schema, then re-run Stage 1 |

---

## Synthetic Data Notice

All interview transcripts, usability notes, and user data in this bundle are **synthetic**
but designed to be realistic representations of a Deusto community research study.
Participant names (Amaia, Kepa, Leire, Diego, Nora) are pseudonyms for fictional composites.
No real personal data is included. The synthetic data was modelled on patterns that real
Deusto community research consistently surfaces.

---

## Project Team Roles (for real deployment)

| Role | Responsibility |
|---|---|
| Design Lead | Owns the Design Thinking process, persona fidelity, prototype quality |
| Product Manager | Owns the roadmap, sprint planning, stakeholder communication |
| AI Engineer | Builds the recommendation engine and NLP submission processing |
| Frontend Developer | Builds the PWA interface using the prototype spec |
| Backend Developer | Builds the API, database, and admin dashboard |
| Institutional Champion | Vice-rector sponsor who commits the university to the response SLA |

---

*University of Deusto · Bilbao · 2025*
*Design Thinking Exercise — AI-Powered Civic Participation*
