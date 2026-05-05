-- Deusto Voice — PostgreSQL Database Schema
-- Version 1.0 · MVP
-- All tables designed for anonymity-by-architecture
-- No PII is stored anywhere in this schema

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─────────────────────────────────────────
-- SESSIONS
-- Anonymous session tokens derived from SSO.
-- No PII. Role group only.
-- ─────────────────────────────────────────
CREATE TABLE sessions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role_group      VARCHAR(20) NOT NULL CHECK (role_group IN ('student','staff','faculty','researcher')),
    lang_pref       VARCHAR(5) NOT NULL DEFAULT 'es' CHECK (lang_pref IN ('es','en')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_active_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at      TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '30 days'
);

CREATE INDEX idx_sessions_expires ON sessions(expires_at);

-- ─────────────────────────────────────────
-- SUBMISSIONS
-- Core community voice table.
-- ai_* columns populated by NLP processor.
-- ─────────────────────────────────────────
CREATE TABLE submissions (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id            UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    category              VARCHAR(30) NOT NULL CHECK (category IN (
                              'spaces','teaching','services','digital','campus_life','other'
                          )),
    raw_text              TEXT NOT NULL CHECK (char_length(raw_text) BETWEEN 5 AND 1000),
    context_text          TEXT,                        -- optional additional context
    ai_cleaned_text       TEXT,                        -- PII-safe processed version
    ai_category           VARCHAR(30),                 -- AI category override
    ai_category_confidence FLOAT CHECK (ai_category_confidence BETWEEN 0 AND 1),
    ai_sentiment          FLOAT CHECK (ai_sentiment BETWEEN -1 AND 1),
    ai_urgency            VARCHAR(10) CHECK (ai_urgency IN ('low','medium','high')),
    ai_themes             TEXT[],                      -- e.g. ARRAY['wifi','infrastructure']
    ai_is_question        BOOLEAN DEFAULT FALSE,
    ai_processed          BOOLEAN DEFAULT FALSE,
    ai_processed_at       TIMESTAMPTZ,
    lang                  VARCHAR(5) DEFAULT 'es',
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_submissions_session ON submissions(session_id);
CREATE INDEX idx_submissions_category ON submissions(category);
CREATE INDEX idx_submissions_created ON submissions(created_at DESC);
CREATE INDEX idx_submissions_themes ON submissions USING GIN(ai_themes);

-- ─────────────────────────────────────────
-- SUBMISSION STATUS
-- Full lifecycle tracking.
-- ─────────────────────────────────────────
CREATE TABLE submission_status (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id       UUID NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
    status              VARCHAR(20) NOT NULL CHECK (status IN (
                            'received','routed','in_review','responded','resolved','closed'
                        )),
    responsible_team    VARCHAR(100),
    sla_deadline        TIMESTAMPTZ,
    notes               TEXT,                          -- internal admin notes (not public)
    changed_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    changed_by_admin    UUID                           -- references admins.id
);

-- Latest status view
CREATE VIEW submission_current_status AS
SELECT DISTINCT ON (submission_id)
    submission_id,
    status,
    responsible_team,
    sla_deadline,
    changed_at
FROM submission_status
ORDER BY submission_id, changed_at DESC;

-- Auto-insert initial 'received' status on new submission
CREATE OR REPLACE FUNCTION auto_status_received()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO submission_status (submission_id, status, sla_deadline)
    VALUES (NEW.id, 'received', NOW() + INTERVAL '10 business days');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_submission_received
AFTER INSERT ON submissions
FOR EACH ROW EXECUTE FUNCTION auto_status_received();

-- ─────────────────────────────────────────
-- AGREEMENTS
-- Community agreement mechanic.
-- One per (submission, session) pair.
-- ─────────────────────────────────────────
CREATE TABLE agreements (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id   UUID NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
    session_id      UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(submission_id, session_id)               -- prevents double-agreeing
);

CREATE INDEX idx_agreements_submission ON agreements(submission_id);

-- Agreement count view (used in feed queries)
CREATE VIEW submission_agreement_counts AS
SELECT submission_id, COUNT(*) AS agreement_count
FROM agreements
GROUP BY submission_id;

-- ─────────────────────────────────────────
-- ADMIN RESPONSES
-- Public responses from responsible teams.
-- ─────────────────────────────────────────
CREATE TABLE responses (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id   UUID NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
    response_text   TEXT NOT NULL CHECK (char_length(response_text) BETWEEN 10 AND 2000),
    admin_id        UUID NOT NULL,
    ai_draft_used   BOOLEAN DEFAULT FALSE,
    ai_draft_edited_pct FLOAT,                     -- % of AI draft that was changed
    is_public       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_responses_submission ON responses(submission_id);

-- ─────────────────────────────────────────
-- OPPORTUNITIES
-- Participation events / consultations / calls.
-- Created by admin team.
-- ─────────────────────────────────────────
CREATE TABLE opportunities (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title                   VARCHAR(200) NOT NULL,
    description             TEXT NOT NULL,
    category                VARCHAR(30),
    target_roles            TEXT[] DEFAULT ARRAY['student','staff','faculty','researcher'],
    date_from               TIMESTAMPTZ,
    date_to                 TIMESTAMPTZ,
    location                VARCHAR(200),
    organiser               VARCHAR(200),
    estimated_time_minutes  INTEGER,
    url                     TEXT,
    is_active               BOOLEAN DEFAULT TRUE,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by_admin        UUID
);

CREATE INDEX idx_opportunities_active ON opportunities(is_active, date_from);
CREATE INDEX idx_opportunities_category ON opportunities(category);

-- ─────────────────────────────────────────
-- RECOMMENDATION EVENTS
-- Tracks AI recommendations shown + clicked.
-- Used for recommendation quality improvement.
-- ─────────────────────────────────────────
CREATE TABLE recommendation_events (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id      UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    opportunity_id  UUID NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
    relevance_score FLOAT,
    reason_text     TEXT,
    shown_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    clicked         BOOLEAN DEFAULT FALSE,
    clicked_at      TIMESTAMPTZ,
    engaged         BOOLEAN DEFAULT FALSE            -- submitted feedback after clicking
);

CREATE INDEX idx_rec_events_session ON recommendation_events(session_id);

-- ─────────────────────────────────────────
-- ADMINS
-- Admin accounts (NOT anonymised — admins are accountable).
-- ─────────────────────────────────────────
CREATE TABLE admins (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           VARCHAR(200) UNIQUE NOT NULL,
    display_name    VARCHAR(100) NOT NULL,
    team            VARCHAR(100) NOT NULL,
    role            VARCHAR(20) DEFAULT 'responder' CHECK (role IN ('responder','manager','superadmin')),
    is_active       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_login_at   TIMESTAMPTZ
);

-- ─────────────────────────────────────────
-- CATEGORY ROUTING CONFIG
-- Maps submission categories to admin teams.
-- Configurable without code changes.
-- ─────────────────────────────────────────
CREATE TABLE category_routing (
    category        VARCHAR(30) PRIMARY KEY,
    primary_team    VARCHAR(100) NOT NULL,
    backup_team     VARCHAR(100),
    sla_days        INTEGER DEFAULT 10,
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO category_routing VALUES
    ('spaces',      'Facilities Management Team',  'Student Services Department', 10),
    ('teaching',    'Academic Affairs Office',      'Vice-rector for Students',    10),
    ('services',    'Student Services Department',  NULL,                          10),
    ('digital',     'IT Services Helpdesk',         'Digital Innovation Office',   7),
    ('campus_life', 'Student Experience Team',      'Student Services Department', 10),
    ('other',       'Student Services Department',  NULL,                          10);

-- ─────────────────────────────────────────
-- DATA RETENTION POLICY (documented as comments)
-- ─────────────────────────────────────────
-- sessions:               Deleted 30 days after expires_at
-- submissions:            Retained 3 years, then anonymised (raw_text → NULL)
-- agreements:             Retained with submissions
-- responses:              Retained 5 years (institutional record)
-- recommendation_events:  Retained 1 year (model improvement)
-- opportunities:          Retained indefinitely (institutional archive)
-- Run: pg_cron job 'dv_data_retention' weekly
