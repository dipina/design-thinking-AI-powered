from fastapi import APIRouter

from app.db import get_pool

router = APIRouter()


@router.get("")
async def stats():
    pool = get_pool()
    submissions_row = await pool.fetchrow(
        "SELECT COUNT(*) AS n FROM submissions WHERE created_at > date_trunc('month', NOW())"
    )
    resolved_row = await pool.fetchrow(
        """SELECT COUNT(DISTINCT submission_id) AS n FROM submission_status
           WHERE status IN ('resolved','closed') AND changed_at > date_trunc('month', NOW())"""
    )
    sla_row = await pool.fetchrow(
        """SELECT
             COUNT(*) FILTER (WHERE status IN ('resolved','closed','responded') AND changed_at <= sla_deadline)::float
               / NULLIF(COUNT(*) FILTER (WHERE status IN ('resolved','closed','responded')), 0) AS rate
           FROM submission_status
           WHERE changed_at > date_trunc('month', NOW())"""
    )
    opportunities_row = await pool.fetchrow(
        "SELECT COUNT(*) AS n FROM opportunities WHERE is_active = TRUE AND (date_to IS NULL OR date_to > NOW())"
    )

    rate = sla_row["rate"]
    return {
        "submissions_this_month": submissions_row["n"],
        "sla_compliance_rate_pct": 100 if rate is None else round(rate * 100),
        "resolved_this_month": resolved_row["n"],
        "active_opportunities": opportunities_row["n"],
    }
