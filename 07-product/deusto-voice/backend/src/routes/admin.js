import { Router } from "express";
import { pool } from "../db.js";
import { requireAdmin } from "../middleware/auth.js";
import { draftResponse } from "../ai/aiEngine.js";
import { invalidateRecommendationCache } from "./recommendations.js";

const router = Router();
router.use(requireAdmin);

const VALID_STATUSES = ["received", "routed", "in_review", "responded", "resolved", "closed"];

router.get("/dashboard", async (req, res, next) => {
  try {
    const { rows: pendingRows } = await pool.query(
      `SELECT COUNT(*)::int AS n FROM submission_current_status WHERE status NOT IN ('resolved','closed')`
    );
    const { rows: overdueRows } = await pool.query(
      `SELECT COUNT(*)::int AS n FROM submission_current_status
       WHERE status NOT IN ('resolved','closed') AND sla_deadline < NOW()`
    );
    const { rows: myTeamRows } = await pool.query(
      `SELECT COUNT(*)::int AS n FROM submission_current_status
       WHERE responsible_team = $1 AND status NOT IN ('resolved','closed')`,
      [req.admin.team]
    );
    const { rows: slaRows } = await pool.query(
      `SELECT
         COUNT(*) FILTER (WHERE status IN ('resolved','closed','responded') AND changed_at <= sla_deadline)::float
           / NULLIF(COUNT(*) FILTER (WHERE status IN ('resolved','closed','responded')), 0) AS rate
       FROM submission_status WHERE changed_at::date = NOW()::date`
    );
    const { rows: themeRows } = await pool.query(
      `SELECT unnest(ai_themes) AS theme, COUNT(*)::int AS n FROM submissions
       WHERE created_at > NOW() - INTERVAL '7 days' AND ai_themes IS NOT NULL
       GROUP BY theme ORDER BY n DESC LIMIT 5`
    );

    res.json({
      pending_submissions: pendingRows[0].n,
      overdue_submissions: overdueRows[0].n,
      my_team_queue: myTeamRows[0].n,
      sla_compliance_today_pct: slaRows[0].rate === null ? 100 : Math.round(slaRows[0].rate * 100),
      top_themes_this_week: themeRows.map((r) => r.theme),
    });
  } catch (err) {
    next(err);
  }
});

router.get("/submissions", async (req, res, next) => {
  try {
    const { status, category, team, overdue_only, sort } = req.query;
    const limit = Math.min(Number(req.query.limit) || 20, 100);
    const offset = Number(req.query.offset) || 0;

    const conditions = [];
    const params = [];
    if (status) {
      params.push(status);
      conditions.push(`st.status = $${params.length}`);
    }
    if (category) {
      params.push(category);
      conditions.push(`s.category = $${params.length}`);
    }
    if (team) {
      params.push(team);
      conditions.push(`st.responsible_team = $${params.length}`);
    }
    if (overdue_only === "true") {
      conditions.push(`st.sla_deadline < NOW() AND st.status NOT IN ('resolved','closed')`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const orderBy = sort === "oldest" ? "s.created_at ASC" : sort === "urgent" ? "s.ai_urgency DESC, s.created_at DESC" : "s.created_at DESC";

    params.push(limit, offset);
    const { rows } = await pool.query(
      `SELECT s.id, s.category, s.raw_text, s.ai_cleaned_text, s.ai_urgency, s.ai_sentiment,
              s.ai_themes, s.moderation_flagged, s.moderation_reason, s.created_at,
              st.status, st.responsible_team, st.sla_deadline,
              COALESCE(ac.agreement_count, 0) AS agreement_count
       FROM submissions s
       LEFT JOIN submission_current_status st ON st.submission_id = s.id
       LEFT JOIN submission_agreement_counts ac ON ac.submission_id = s.id
       ${where}
       ORDER BY ${orderBy}
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    res.json({ submissions: rows });
  } catch (err) {
    next(err);
  }
});

router.patch("/submissions/:id", async (req, res, next) => {
  try {
    const { status, responsible_team, sla_deadline, internal_notes } = req.body || {};
    if (status && !VALID_STATUSES.includes(status)) {
      return res.status(400).json({ error: "invalid_status", allowed: VALID_STATUSES });
    }
    const { rows: currentRows } = await pool.query(
      "SELECT * FROM submission_current_status WHERE submission_id = $1", [req.params.id]
    );
    if (currentRows.length === 0) return res.status(404).json({ error: "not_found" });
    const current = currentRows[0];

    await pool.query(
      `INSERT INTO submission_status (submission_id, status, responsible_team, sla_deadline, notes, changed_by_admin)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        req.params.id,
        status || current.status,
        responsible_team || current.responsible_team,
        sla_deadline || current.sla_deadline,
        internal_notes || null,
        req.admin.id,
      ]
    );

    const { rows: sessionRow } = await pool.query("SELECT session_id FROM submissions WHERE id = $1", [req.params.id]);
    if (sessionRow[0]) invalidateRecommendationCache(sessionRow[0].session_id);

    res.json({ updated: true });
  } catch (err) {
    next(err);
  }
});

router.post("/submissions/:id/draft", async (req, res, next) => {
  try {
    const { action_status, known_context } = req.body || {};
    const { rows } = await pool.query(
      `SELECT s.raw_text, s.category, s.ai_themes, s.lang, st.responsible_team
       FROM submissions s LEFT JOIN submission_current_status st ON st.submission_id = s.id
       WHERE s.id = $1`,
      [req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: "not_found" });
    const s = rows[0];

    const draft = await draftResponse({
      submission_text: s.raw_text,
      category: s.category,
      ai_themes: s.ai_themes,
      responsible_team: s.responsible_team || "Student Services Department",
      action_status: action_status || "investigating",
      known_context: known_context || "",
      lang: s.lang,
    });

    res.json({ draft });
  } catch (err) {
    next(err);
  }
});

router.post("/submissions/:id/respond", async (req, res, next) => {
  try {
    const { response_text, ai_draft_used, ai_draft_edited_pct, new_status } = req.body || {};
    if (typeof response_text !== "string" || response_text.trim().length < 10) {
      return res.status(400).json({ error: "invalid_response_text" });
    }

    await pool.query(
      `INSERT INTO responses (submission_id, response_text, admin_id, ai_draft_used, ai_draft_edited_pct)
       VALUES ($1,$2,$3,$4,$5)`,
      [req.params.id, response_text.trim(), req.admin.id, Boolean(ai_draft_used), ai_draft_edited_pct ?? null]
    );

    const status = new_status && VALID_STATUSES.includes(new_status) ? new_status : "responded";
    const { rows: currentRows } = await pool.query(
      "SELECT * FROM submission_current_status WHERE submission_id = $1", [req.params.id]
    );
    await pool.query(
      `INSERT INTO submission_status (submission_id, status, responsible_team, sla_deadline, changed_by_admin)
       VALUES ($1,$2,$3,$4,$5)`,
      [req.params.id, status, currentRows[0]?.responsible_team, currentRows[0]?.sla_deadline, req.admin.id]
    );

    const { rows: sessionRow } = await pool.query("SELECT session_id FROM submissions WHERE id = $1", [req.params.id]);
    if (sessionRow[0]) invalidateRecommendationCache(sessionRow[0].session_id);

    res.json({ responded: true });
  } catch (err) {
    next(err);
  }
});

// --- Opportunities CRUD ---

router.post("/opportunities", async (req, res, next) => {
  try {
    const { title, description, category, target_roles, date_from, date_to, location, organiser, estimated_time_minutes, url } = req.body || {};
    if (!title || !description) return res.status(400).json({ error: "missing_fields" });

    const { rows } = await pool.query(
      `INSERT INTO opportunities
        (title, description, category, target_roles, date_from, date_to, location, organiser, estimated_time_minutes, url, created_by_admin)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
      [
        title, description, category || null,
        target_roles && target_roles.length ? target_roles : ["student", "staff", "faculty", "researcher"],
        date_from || null, date_to || null, location || null, organiser || null,
        estimated_time_minutes || null, url || null, req.admin.id,
      ]
    );
    res.status(201).json({ id: rows[0].id });
  } catch (err) {
    next(err);
  }
});

router.patch("/opportunities/:id", async (req, res, next) => {
  try {
    const fields = ["title", "description", "category", "target_roles", "date_from", "date_to", "location", "organiser", "estimated_time_minutes", "url", "is_active"];
    const updates = [];
    const params = [];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        params.push(req.body[f]);
        updates.push(`${f} = $${params.length}`);
      }
    }
    if (updates.length === 0) return res.status(400).json({ error: "no_fields_to_update" });
    params.push(req.params.id);
    await pool.query(`UPDATE opportunities SET ${updates.join(", ")} WHERE id = $${params.length}`, params);
    res.json({ updated: true });
  } catch (err) {
    next(err);
  }
});

router.delete("/opportunities/:id", async (req, res, next) => {
  try {
    await pool.query("UPDATE opportunities SET is_active = FALSE WHERE id = $1", [req.params.id]);
    res.json({ deactivated: true });
  } catch (err) {
    next(err);
  }
});

router.get("/opportunities", async (req, res, next) => {
  try {
    const { rows } = await pool.query("SELECT * FROM opportunities ORDER BY created_at DESC");
    res.json({ opportunities: rows });
  } catch (err) {
    next(err);
  }
});

export default router;
