import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.db import get_pool
from app.deps import require_admin
from app.ai import engine as ai_engine
from app.routers.recommendations import invalidate_recommendation_cache

router = APIRouter(dependencies=[Depends(require_admin)])

VALID_STATUSES = ["received", "routed", "in_review", "responded", "resolved", "closed"]


def _parse_dt(value):
    """asyncpg needs a real datetime for timestamptz parameters — unlike
    Node's pg driver, it won't auto-cast an ISO string server-side."""
    if value is None or isinstance(value, datetime.datetime):
        return value
    return datetime.datetime.fromisoformat(value.replace("Z", "+00:00"))


class PatchSubmissionBody(BaseModel):
    status: str | None = None
    responsible_team: str | None = None
    sla_deadline: str | None = None
    internal_notes: str | None = None


class DraftBody(BaseModel):
    action_status: str | None = "investigating"
    known_context: str | None = ""


class RespondBody(BaseModel):
    response_text: str
    ai_draft_used: bool | None = False
    ai_draft_edited_pct: float | None = None
    new_status: str | None = None


class OpportunityBody(BaseModel):
    title: str | None = None
    description: str | None = None
    category: str | None = None
    target_roles: list[str] | None = None
    date_from: str | None = None
    date_to: str | None = None
    location: str | None = None
    organiser: str | None = None
    estimated_time_minutes: int | None = None
    url: str | None = None
    is_active: bool | None = None


@router.get("/dashboard")
async def dashboard(admin: dict = Depends(require_admin)):
    pool = get_pool()
    pending = await pool.fetchrow(
        "SELECT COUNT(*) AS n FROM submission_current_status WHERE status NOT IN ('resolved','closed')"
    )
    overdue = await pool.fetchrow(
        """SELECT COUNT(*) AS n FROM submission_current_status
           WHERE status NOT IN ('resolved','closed') AND sla_deadline < NOW()"""
    )
    my_team = await pool.fetchrow(
        """SELECT COUNT(*) AS n FROM submission_current_status
           WHERE responsible_team = $1 AND status NOT IN ('resolved','closed')""",
        admin["team"],
    )
    sla = await pool.fetchrow(
        """SELECT
             COUNT(*) FILTER (WHERE status IN ('resolved','closed','responded') AND changed_at <= sla_deadline)::float
               / NULLIF(COUNT(*) FILTER (WHERE status IN ('resolved','closed','responded')), 0) AS rate
           FROM submission_status WHERE changed_at::date = NOW()::date"""
    )
    themes = await pool.fetch(
        """SELECT unnest(ai_themes) AS theme, COUNT(*) AS n FROM submissions
           WHERE created_at > NOW() - INTERVAL '7 days' AND ai_themes IS NOT NULL
           GROUP BY theme ORDER BY n DESC LIMIT 5"""
    )

    return {
        "pending_submissions": pending["n"],
        "overdue_submissions": overdue["n"],
        "my_team_queue": my_team["n"],
        "sla_compliance_today_pct": 100 if sla["rate"] is None else round(sla["rate"] * 100),
        "top_themes_this_week": [t["theme"] for t in themes],
    }


@router.get("/submissions")
async def list_submissions(
    status: str | None = None,
    category: str | None = None,
    team: str | None = None,
    overdue_only: str | None = None,
    sort: str | None = None,
    limit: int = 20,
    offset: int = 0,
):
    pool = get_pool()
    limit = min(limit, 100)

    conditions = []
    params: list = []
    if status:
        params.append(status)
        conditions.append(f"st.status = ${len(params)}")
    if category:
        params.append(category)
        conditions.append(f"s.category = ${len(params)}")
    if team:
        params.append(team)
        conditions.append(f"st.responsible_team = ${len(params)}")
    if overdue_only == "true":
        conditions.append("st.sla_deadline < NOW() AND st.status NOT IN ('resolved','closed')")

    where = f"WHERE {' AND '.join(conditions)}" if conditions else ""
    order_by = (
        "s.created_at ASC" if sort == "oldest"
        else "s.ai_urgency DESC, s.created_at DESC" if sort == "urgent"
        else "s.created_at DESC"
    )

    params.append(limit)
    limit_idx = len(params)
    params.append(offset)
    offset_idx = len(params)

    rows = await pool.fetch(
        f"""SELECT s.id, s.category, s.raw_text, s.ai_cleaned_text, s.ai_urgency, s.ai_sentiment,
                   s.ai_themes, s.moderation_flagged, s.moderation_reason, s.created_at,
                   st.status, st.responsible_team, st.sla_deadline,
                   COALESCE(ac.agreement_count, 0) AS agreement_count
            FROM submissions s
            LEFT JOIN submission_current_status st ON st.submission_id = s.id
            LEFT JOIN submission_agreement_counts ac ON ac.submission_id = s.id
            {where}
            ORDER BY {order_by}
            LIMIT ${limit_idx} OFFSET ${offset_idx}""",
        *params,
    )

    return {"submissions": [dict(r) | {"id": str(r["id"])} for r in rows]}


@router.patch("/submissions/{submission_id}")
async def patch_submission(submission_id: str, body: PatchSubmissionBody, admin: dict = Depends(require_admin)):
    if body.status and body.status not in VALID_STATUSES:
        raise HTTPException(status_code=400, detail={"error": "invalid_status", "allowed": VALID_STATUSES})

    pool = get_pool()
    current = await pool.fetchrow("SELECT * FROM submission_current_status WHERE submission_id = $1", submission_id)
    if current is None:
        raise HTTPException(status_code=404, detail={"error": "not_found"})

    await pool.execute(
        """INSERT INTO submission_status (submission_id, status, responsible_team, sla_deadline, notes, changed_by_admin)
           VALUES ($1,$2,$3,$4,$5,$6)""",
        submission_id,
        body.status or current["status"],
        body.responsible_team or current["responsible_team"],
        _parse_dt(body.sla_deadline) or current["sla_deadline"],
        body.internal_notes,
        admin["id"],
    )

    session_row = await pool.fetchrow("SELECT session_id FROM submissions WHERE id = $1", submission_id)
    if session_row:
        await invalidate_recommendation_cache(session_row["session_id"])

    return {"updated": True}


@router.post("/submissions/{submission_id}/draft")
async def draft(submission_id: str, body: DraftBody):
    pool = get_pool()
    row = await pool.fetchrow(
        """SELECT s.raw_text, s.category, s.ai_themes, s.lang, st.responsible_team
           FROM submissions s LEFT JOIN submission_current_status st ON st.submission_id = s.id
           WHERE s.id = $1""",
        submission_id,
    )
    if row is None:
        raise HTTPException(status_code=404, detail={"error": "not_found"})

    draft_text = await ai_engine.draft_response(
        submission_text=row["raw_text"],
        category=row["category"],
        ai_themes=row["ai_themes"],
        responsible_team=row["responsible_team"] or "Student Services Department",
        action_status=body.action_status or "investigating",
        known_context=body.known_context or "",
        lang=row["lang"],
    )
    return {"draft": draft_text}


@router.post("/submissions/{submission_id}/respond")
async def respond(submission_id: str, body: RespondBody, admin: dict = Depends(require_admin)):
    if len((body.response_text or "").strip()) < 10:
        raise HTTPException(status_code=400, detail={"error": "invalid_response_text"})

    pool = get_pool()
    await pool.execute(
        """INSERT INTO responses (submission_id, response_text, admin_id, ai_draft_used, ai_draft_edited_pct)
           VALUES ($1,$2,$3,$4,$5)""",
        submission_id, body.response_text.strip(), admin["id"], bool(body.ai_draft_used), body.ai_draft_edited_pct,
    )

    status = body.new_status if body.new_status in VALID_STATUSES else "responded"
    current = await pool.fetchrow("SELECT * FROM submission_current_status WHERE submission_id = $1", submission_id)
    await pool.execute(
        """INSERT INTO submission_status (submission_id, status, responsible_team, sla_deadline, changed_by_admin)
           VALUES ($1,$2,$3,$4,$5)""",
        submission_id, status,
        current["responsible_team"] if current else None,
        current["sla_deadline"] if current else None,
        admin["id"],
    )

    session_row = await pool.fetchrow("SELECT session_id FROM submissions WHERE id = $1", submission_id)
    if session_row:
        await invalidate_recommendation_cache(session_row["session_id"])

    return {"responded": True}


# --- Opportunities CRUD ---

@router.post("/opportunities")
async def create_opportunity(body: OpportunityBody, admin: dict = Depends(require_admin)):
    if not body.title or not body.description:
        raise HTTPException(status_code=400, detail={"error": "missing_fields"})

    pool = get_pool()
    row = await pool.fetchrow(
        """INSERT INTO opportunities
            (title, description, category, target_roles, date_from, date_to, location, organiser, estimated_time_minutes, url, created_by_admin)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id""",
        body.title, body.description, body.category,
        body.target_roles if body.target_roles else ["student", "staff", "faculty", "researcher"],
        _parse_dt(body.date_from), _parse_dt(body.date_to), body.location, body.organiser,
        body.estimated_time_minutes, body.url, admin["id"],
    )
    return {"id": str(row["id"])}


@router.patch("/opportunities/{opportunity_id}")
async def patch_opportunity(opportunity_id: str, body: OpportunityBody):
    fields = body.model_dump(exclude_unset=True)
    if not fields:
        raise HTTPException(status_code=400, detail={"error": "no_fields_to_update"})

    pool = get_pool()
    set_clauses = []
    params: list = []
    for key, value in fields.items():
        if key in ("date_from", "date_to"):
            value = _parse_dt(value)
        params.append(value)
        set_clauses.append(f"{key} = ${len(params)}")
    params.append(opportunity_id)

    await pool.execute(f"UPDATE opportunities SET {', '.join(set_clauses)} WHERE id = ${len(params)}", *params)
    return {"updated": True}


@router.delete("/opportunities/{opportunity_id}")
async def delete_opportunity(opportunity_id: str):
    pool = get_pool()
    await pool.execute("UPDATE opportunities SET is_active = FALSE WHERE id = $1", opportunity_id)
    return {"deactivated": True}


@router.get("/opportunities")
async def list_opportunities():
    pool = get_pool()
    rows = await pool.fetch("SELECT * FROM opportunities ORDER BY created_at DESC")
    return {"opportunities": [dict(r) | {"id": str(r["id"])} for r in rows]}
