import { Router } from "express";
import { pool } from "../db.js";
import { requireSession } from "../middleware/auth.js";
import { invalidateRecommendationCache } from "./recommendations.js";

const router = Router();

router.get("/", async (req, res, next) => {
  try {
    const sort = req.query.sort === "agreed" ? "agreed" : "recent";
    const category = req.query.category || null;
    const limit = Math.min(Number(req.query.limit) || 20, 50);
    const offset = Number(req.query.offset) || 0;
    const sessionId = req.session?.id || null;

    const params = [sessionId, limit, offset];
    let where = "WHERE s.moderation_flagged = FALSE";
    if (category) {
      params.push(category);
      where += ` AND s.category = $${params.length}`;
    }

    const orderBy = sort === "agreed" ? "agreement_count DESC, s.created_at DESC" : "s.created_at DESC";

    const { rows } = await pool.query(
      `SELECT s.id, s.category, COALESCE(s.ai_cleaned_text, s.raw_text) AS text, s.created_at,
              st.status,
              COALESCE(ac.agreement_count, 0) AS agreement_count,
              EXISTS (
                SELECT 1 FROM agreements a WHERE a.submission_id = s.id AND a.session_id = $1
              ) AS my_agreement
       FROM submissions s
       LEFT JOIN submission_current_status st ON st.submission_id = s.id
       LEFT JOIN submission_agreement_counts ac ON ac.submission_id = s.id
       ${where}
       ORDER BY ${orderBy}
       LIMIT $2 OFFSET $3`,
      params
    );

    const { rows: totalRows } = await pool.query(
      `SELECT COUNT(*)::int AS n FROM submissions s ${where.replace(/\$1/, "NULL")}`
    );

    res.json({
      items: rows.map((r) => ({
        id: r.id,
        category: r.category,
        text: r.text,
        agreement_count: r.agreement_count,
        my_agreement: sessionId ? r.my_agreement : false,
        status: r.status || "received",
        created_at: r.created_at,
      })),
      total: totalRows[0].n,
      has_more: offset + rows.length < totalRows[0].n,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/:id/agree", requireSession, async (req, res, next) => {
  try {
    const { rows: subRows } = await pool.query("SELECT session_id FROM submissions WHERE id = $1", [req.params.id]);
    if (subRows.length === 0) return res.status(404).json({ error: "not_found" });
    if (subRows[0].session_id === req.session.id) {
      return res.status(400).json({ error: "cannot_agree_own_submission" });
    }

    const { rows: existing } = await pool.query(
      "SELECT id FROM agreements WHERE submission_id = $1 AND session_id = $2",
      [req.params.id, req.session.id]
    );

    let agreed;
    if (existing.length > 0) {
      await pool.query("DELETE FROM agreements WHERE id = $1", [existing[0].id]);
      agreed = false;
    } else {
      await pool.query("INSERT INTO agreements (submission_id, session_id) VALUES ($1, $2)", [req.params.id, req.session.id]);
      agreed = true;
    }

    const { rows: countRows } = await pool.query(
      "SELECT COUNT(*)::int AS n FROM agreements WHERE submission_id = $1",
      [req.params.id]
    );

    invalidateRecommendationCache(req.session.id);

    res.json({ agreed, new_count: countRows[0].n });
  } catch (err) {
    next(err);
  }
});

export default router;
