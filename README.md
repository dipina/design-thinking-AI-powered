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
│   ├── project-charter.md            Vision, scope, team, timeline
│   ├── design-thinking-map.md        How the 6 stages connect to the product
│   └── glossary.md                   Key terms used throughout
│
├── 01-empathise/
│   ├── SKILL.md                      Claude Code skill: EmpathyMapper
│   ├── data/
│   │   ├── questionnaire.md          35-min interview guide (12 questions)
│   │   ├── interviews.json           5 synthetic interview transcripts
│   │   └── field-notes.md            Observational notes from campus visits
│   └── outputs/
│       └── empathy-map.json          Stage output: map, pain points, personas
│
├── 02-define/
│   ├── SKILL.md                      Claude Code skill: ProblemFramer
│   └── outputs/
│       └── problem-brief.json        POV statements, HMWs, design brief
│
├── 03-ideate/
│   ├── SKILL.md                      Claude Code skill: IdeaGenerator
│   ├── data/
│   │   └── ideation-workshop.md      Facilitation guide for live workshop
│   └── outputs/
│       └── ideas.json                22 scored concepts, top 5 developed
│
├── 04-prototype/
│   ├── SKILL.md                      Claude Code skill: PrototypeCrafter
│   ├── prototype-v1.html             Lo-fi HTML prototype (Voz Deusto MVP)
│   ├── prototype-v2.html             Iterated prototype post-testing
│   ├── deusto-voice-demo.html        ★ Full AI-powered demo (calls Claude API)
│   └── outputs/
│       └── prototype-spec.json       Screen specs, microcopy, assumptions
│
├── 05-test/
│   ├── SKILL.md                      Claude Code skill: TestAnalyser
│   ├── data/
│   │   ├── usability-notes.json      5 synthetic test sessions + SUS scores
│   │   └── test-script-v2.md        Moderated test script for iteration 2
│   └── outputs/
│       └── test-report.json          SUS 78.6, assumptions, issue backlog
│
├── 06-implement/
│   ├── SKILL.md                      Claude Code skill: LaunchPlanner
│   ├── technical-spec.md             ★ Full platform architecture & AI design
│   ├── api-design.md                 REST API endpoints specification
│   ├── ai-engine-spec.md             ★ Recommendation & NLP engine design
│   ├── database-schema.sql           PostgreSQL schema (anonymised)
│   ├── sprint-backlog.csv            Jira-ready sprint stories
│   └── outputs/
│       └── launch-plan.json          MVP features, roadmap, metrics, comms
│
└── assets/
    ├── personas/
    │   ├── elena.md                  Full character sketch — The Silent Majority
    │   ├── marcos.md                 Full character sketch — The Informed Sceptic
    │   └── sira.md                   Full character sketch — The Peripheral Insider
    └── wireframes/
        └── wireframe-annotations.md  Screen-by-screen design notes
```

---

## Running the pipeline in Claude Code

Install Claude Code:
```bash
npm install -g @anthropic-ai/claude-code
```

Run a single stage:
```bash
cd deusto-voice
claude
# Then say: "Run the EmpathyMapper skill in 01-empathise/SKILL.md on 01-empathise/data/interviews.json"
```

Run the full pipeline:
```bash
# Say to Claude Code:
"Run the complete Deusto Voice Design Thinking pipeline. Read each SKILL.md before
executing that stage. Stages 1-6 are in folders 01-empathise through 06-implement.
Each stage reads the previous stage's output. Print a status line after each stage."
```

---

## The AI Demo

Open `04-prototype/deusto-voice-demo.html` in a browser.

This is a full interactive demo of Deusto Voice powered by the Claude API. It includes:
- Conversational feedback submission (NLP, no categories)
- AI-powered participation recommendations based on user profile
- Simulated community feed with agreement mechanics
- Mock admin response workflow

The demo requires an Anthropic API key. Enter it in the settings panel when prompted.

---

## Synthetic data notice

All interview transcripts, usability notes, and user data in this bundle are **synthetic**
but designed to be realistic representations of a Deusto community research study. Participant
names (Amaia, Kepa, Leire, Diego, Nora) are pseudonyms for fictional composites. No real
personal data is included.

---

## Project team roles (for real deployment)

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
