# Wireframe Annotations — Deusto Voice
## Screen-by-Screen Design Notes

---

## S01 — Home

**Purpose:** Orient, invite, build trust in the first 3 seconds.

**Critical design decisions:**
- The community stat (142 voices this month) must be prominent — it's the first signal that this is alive, not abandoned
- The trust bar is tiny but essential: "Reviewed by responsible teams · 10-day commitment · Anonymous by design" — this is the anti-vaporware statement
- SLA compliance rate (94%) displayed alongside the count: social proof of institutional follow-through
- Only ONE primary CTA: "Raise your voice" — no decision paralysis
- Secondary CTAs for For You and Feed — these become the primary destination for returning users

**For You tab (S08 — new in v2):**
The AI recommendation tab is the feature that elevates Deusto Voice above a suggestion box.
It must be discoverable from the home screen with a subtle ✨ indicator that something
new is waiting. Do not use a red notification badge — that signals anxiety, not invitation.

---

## S02 — Category selector

**Purpose:** Help users find the right bucket without reading.

**Critical design decisions:**
- Icons do the heavy lifting — the label confirms
- "Otra cosa" (Something else) uses a dashed border to signal it's different: a catch-all, not a real category
- 6 tiles max — any more creates the "wrong category anxiety" the current system suffers from
- Subtext: "Or write freely — AI detects the topic automatically" — this reduces category anxiety entirely for uncertain users

**v2 change:** Added AI auto-categorisation note — users who skip category selection can write freely and the NLP processor assigns the category.

---

## S03 — Submission form

**Purpose:** Capture the concern with minimum friction.

**Critical design decisions:**
- Character limit is 500 (increased from 140 in v1) — based on Marcos/Kepa persona wanting to submit substantive ideas, not just one-liners
- The anonymity badge with a "How does this work?" tap-link is the P0 fix from test report — it must be visible and answer the question in plain language, not legal language
- AI thinking indicator shows while NLP processes — this makes the technology tangible and trustworthy, not magical
- AI preview (optional): after processing, a brief "Here's what AI understood: [category] · [themes]" preview lets users confirm or correct the AI's interpretation

---

## S04 — Confirmation

**Purpose:** Make the act of submitting feel meaningful immediately.

**Critical design decisions:**
- Community signal: "X people raised voices in this area" — the specific number is the emotional payload. "23 people" is concrete; "many people" is vague
- Response commitment with team name and date — not a generic "we'll be in touch"
- AI analysis box (new): shows themes, urgency and summary derived by AI — this makes the AI visible and verifiable, not a black box
- For You CTA is primary: after submitting, the most engaging next action is to see what opportunities match their interests

---

## S05 — My Submissions

**Purpose:** Track the lifecycle of everything you've raised.

**Critical design decisions:**
- Routing-aware status: "Passed to IT Services Helpdesk — responding by Nov 14" — the P0 fix from test report
- Agreement count visible per submission — shows collective validation is growing
- Response text visible inline when posted — closes the loop in the same interface where the submission was made
- No "archive" or "closed" hiding old submissions — transparency means showing the full history

---

## S06 — Community Feed

**Purpose:** Transform individual acts into collective signal.

**Critical design decisions:**
- Default sort: recent — not by agreement count, which would create a popularity contest
- Acuerdo button size: 44px minimum tap target — must be easy for thumbs
- Agreement count: 18px bold in the accent colour — this is the most important number on the card, not the smallest
- Status badge on every card — the community can see when things are being actioned, not just submitted
- No user attribution — truly anonymous, even to the observer

---

## S07 — Admin Dashboard

**Purpose:** Make responding to community submissions operationally easy.

**Critical design decisions:**
- SLA countdown is the most prominent element per card: "6 days remaining" in amber, "OVERDUE" in red
- AI draft button is secondary, not primary — admin agency is preserved; AI is an assistant
- Routing controls allow admin to forward to another team with one tap — reduces "not my department" friction
- Team queue filter is the default view — admins only see what they're responsible for

---

## S08 — For You (Recommendations)

**Purpose:** Proactively connect community members to participation opportunities they'll actually engage with.

**Critical design decisions:**
- Relevance score (%) displayed prominently — transparency about why something was recommended
- The reason field is the most important UX element: "You've raised infrastructure concerns twice — this vote allocates budget directly to campus improvements." — one personal sentence that does more than any algorithm score
- Opportunity cards show: title, organiser, date, location, estimated time — all the info needed to decide in 5 seconds
- "Nothing relevant this week" is a valid and honest state — do not pad with irrelevant opportunities
- Refresh button available — for users who want to re-run the recommendation after new activity
