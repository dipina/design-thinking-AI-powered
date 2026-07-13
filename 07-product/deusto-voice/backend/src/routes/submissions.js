import { Router } from "express";
import { pool } from "../db.js";
import { requireSession } from "../middleware/auth.js";
import { processSubmission, moderateContent } from "../ai/aiEngine.js";
import { invalidateRecommendationCache } from "./recommendations.js";

const router = Router();
const DAILY_LIMIT = Number(process.env.SUBMISSION_DAILY_LIMIT || 5);
const VALID_CATEGORIES = ["spaces", "teaching", "services", "digital", "campus_life", "other"];

router.post("/", requireSession, async (req, res, next) => {
  try {
    const { category, raw_text, context_text, lang } = req.body || {};

    if (!VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: "invalid_category", allowed: VALID_CATEGORIES });
    }
    if (typeof raw_text !== "string" || raw_text.trim().length < 5 || raw_text.length > 1000) {
      return res.status(400).json({ error: "invalid_raw_text", message: "raw_text must be 5–1000 characters" });
    }

    // Rate limit: N submissions per session per rolling 24h (technical-spec.md §8).
    const { rows: countRows } = await pool.query(
      `SELECT COUNT(*)::int AS n FROM submissions WHERE session_id = $1 AND created_at > NOW() - INTERVAL '24 hours'`,
      [req.session.id]
    );
    if (countRows[0].n >= DAILY_LIMIT) {
      return res.status(429).json({ error: "rate_limited", message: `Max ${DAILY_LIMIT} submissions per 24h.` });
    }

    // Module 4: content moderation pre-screen, fires before submission processing.
    const moderation = await moderateContent(raw_text);

    // Module 1: submission NLP processing.
    let ai;
    try {
      ai = await processSubmission({
        raw_text,
        lang: lang || req.session.lang_pref,
        role_group: req.session.role_group,
        category_hint: category,
      });
    } catch (err) {
      console.error("[submissions] AI processing failed, storing with hint only:", err.message);
      ai = null;
    }

    const insertResult = await pool.query(
      `INSERT INTO submissions
        (session_id, category, raw_text, context_text, ai_cleaned_text, ai_category,
         ai_category_confidence, ai_sentiment, ai_urgency, ai_themes, ai_is_question,
         ai_processed, ai_processed_at, ai_source, moderation_flagged, moderation_reason, lang)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
       RETURNING id, category, created_at`,
      [
        req.session.id,
        category,
        raw_text.trim(),
        context_text || null,
        ai ? ai.cleaned_text : null,
        ai ? ai.category : null,
        ai ? ai.category_confidence : null,
        ai ? ai.sentiment : null,
        ai ? ai.urgency : null,
        ai ? ai.themes : null,
        ai ? ai.is_question : null,
        Boolean(ai),
        ai ? new Date() : null,
        ai ? ai.source : "local",
        !moderation.is_appropriate,
        moderation.is_appropriate ? null : moderation.flag_reason,
        lang || req.session.lang_pref,
      ]
    );
    const submission = insertResult.rows[0];

    // Apply AI category override when confidence is high enough (technical-spec.md §7a).
    if (ai && ai.category && ai.category_confidence > 0.85 && ai.category !== category) {
      await pool.query("UPDATE submissions SET category = $1 WHERE id = $2", [ai.category, submission.id]);
      submission.category = ai.category;
    }

    const { rows: statusRows } = await pool.query(
      "SELECT status, sla_deadline FROM submission_current_status WHERE submission_id = $1",
      [submission.id]
    );
    const { rows: countInCategory } = await pool.query(
      "SELECT COUNT(*)::int AS n FROM submissions WHERE category = $1", [submission.category]
    );

    invalidateRecommendationCache(req.session.id);

    res.status(201).json({
      id: submission.id,
      status: statusRows[0]?.status || "received",
      sla_deadline: statusRows[0]?.sla_deadline || null,
      community_count_in_category: countInCategory[0].n,
      ai_processing: ai ? "done" : "queued",
      moderation_flagged: !moderation.is_appropriate,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/mine", requireSession, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT s.id, s.category, s.raw_text, s.ai_cleaned_text, s.created_at, s.ai_urgency,
              s.ai_themes, s.moderation_flagged,
              st.status, st.responsible_team, st.sla_deadline,
              COALESCE(ac.agreement_count, 0) AS agreement_count,
              r.response_text, r.created_at AS response_at
       FROM submissions s
       LEFT JOIN submission_current_status st ON st.submission_id = s.id
       LEFT JOIN submission_agreement_counts ac ON ac.submission_id = s.id
       LEFT JOIN LATERAL (
         SELECT response_text, created_at FROM responses
         WHERE submission_id = s.id AND is_public = TRUE
         ORDER BY created_at DESC LIMIT 1
       ) r ON TRUE
       WHERE s.session_id = $1
       ORDER BY s.created_at DESC`,
      [req.session.id]
    );

    res.json({
      submissions: rows.map((row) => ({
        id: row.id,
        category: row.category,
        cleaned_text: row.ai_cleaned_text || row.raw_text,
        created_at: row.created_at,
        status: row.status || "received",
        responsible_team: row.responsible_team,
        sla_deadline: row.sla_deadline,
        agreement_count: row.agreement_count,
        urgency: row.ai_urgency,
        themes: row.ai_themes,
        flagged: row.moderation_flagged,
        response: row.response_text ? { text: row.response_text, created_at: row.response_at } : null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", requireSession, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT s.*, st.status, st.responsible_team, st.sla_deadline,
              COALESCE(ac.agreement_count, 0) AS agreement_count
       FROM submissions s
       LEFT JOIN submission_current_status st ON st.submission_id = s.id
       LEFT JOIN submission_agreement_counts ac ON ac.submission_id = s.id
       WHERE s.id = $1 AND s.session_id = $2`,
      [req.params.id, req.session.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: "not_found" });

    const { rows: responses } = await pool.query(
      "SELECT response_text, created_at FROM responses WHERE submission_id = $1 AND is_public = TRUE ORDER BY created_at DESC",
      [req.params.id]
    );

    const s = rows[0];
    res.json({
      id: s.id,
      category: s.category,
      raw_text: s.raw_text,
      cleaned_text: s.ai_cleaned_text,
      context_text: s.context_text,
      created_at: s.created_at,
      status: s.status || "received",
      responsible_team: s.responsible_team,
      sla_deadline: s.sla_deadline,
      agreement_count: s.agreement_count,
      themes: s.ai_themes,
      urgency: s.ai_urgency,
      sentiment: s.ai_sentiment,
      responses,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
