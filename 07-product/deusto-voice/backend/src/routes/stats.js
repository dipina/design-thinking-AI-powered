import { Router } from "express";
import { pool } from "../db.js";

const router = Router();

router.get("/", async (req, res, next) => {
  try {
    const { rows: submissionsRows } = await pool.query(
      `SELECT COUNT(*)::int AS n FROM submissions WHERE created_at > date_trunc('month', NOW())`
    );
    const { rows: resolvedRows } = await pool.query(
      `SELECT COUNT(DISTINCT submission_id)::int AS n FROM submission_status
       WHERE status IN ('resolved','closed') AND changed_at > date_trunc('month', NOW())`
    );
    const { rows: slaRows } = await pool.query(
      `SELECT
         COUNT(*) FILTER (WHERE status IN ('resolved','closed','responded') AND changed_at <= sla_deadline)::float
           / NULLIF(COUNT(*) FILTER (WHERE status IN ('resolved','closed','responded')), 0) AS rate
       FROM submission_status
       WHERE changed_at > date_trunc('month', NOW())`
    );
    const { rows: opportunityRows } = await pool.query(
      `SELECT COUNT(*)::int AS n FROM opportunities WHERE is_active = TRUE AND (date_to IS NULL OR date_to > NOW())`
    );

    const rate = slaRows[0].rate;
    res.json({
      submissions_this_month: submissionsRows[0].n,
      sla_compliance_rate_pct: rate === null ? 100 : Math.round(rate * 100),
      resolved_this_month: resolvedRows[0].n,
      active_opportunities: opportunityRows[0].n,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
