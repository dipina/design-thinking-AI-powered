from fastapi import APIRouter, Depends, HTTPException, Request

from app.db import get_pool
from app.deps import require_session, get_current_session
from app.routers.recommendations import invalidate_recommendation_cache

router = APIRouter()


@router.get("")
async def list_feed(
    request: Request,
    sort: str = "recent",
    category: str | None = None,
    limit: int = 20,
    offset: int = 0,
):
    session = await get_current_session(request)
    session_id = session["id"] if session else None
    limit = min(limit, 50)

    pool = get_pool()
    where = "WHERE s.moderation_flagged = FALSE"
    params: list = [session_id]
    if category:
        params.append(category)
        where += f" AND s.category = ${len(params)}"

    order_by = "agreement_count DESC, s.created_at DESC" if sort == "agreed" else "s.created_at DESC"

    params.append(limit)
    limit_idx = len(params)
    params.append(offset)
    offset_idx = len(params)

    rows = await pool.fetch(
        f"""SELECT s.id, s.category, COALESCE(s.ai_cleaned_text, s.raw_text) AS text, s.created_at,
                   st.status,
                   COALESCE(ac.agreement_count, 0) AS agreement_count,
                   EXISTS (
                     SELECT 1 FROM agreements a WHERE a.submission_id = s.id AND a.session_id = $1
                   ) AS my_agreement
            FROM submissions s
            LEFT JOIN submission_current_status st ON st.submission_id = s.id
            LEFT JOIN submission_agreement_counts ac ON ac.submission_id = s.id
            {where}
            ORDER BY {order_by}
            LIMIT ${limit_idx} OFFSET ${offset_idx}""",
        *params,
    )

    count_params = [category] if category else []
    count_where = "WHERE s.moderation_flagged = FALSE" + (" AND s.category = $1" if category else "")
    total_row = await pool.fetchrow(f"SELECT COUNT(*) AS n FROM submissions s {count_where}", *count_params)

    items = [
        {
            "id": str(r["id"]),
            "category": r["category"],
            "text": r["text"],
            "agreement_count": r["agreement_count"],
            "my_agreement": bool(r["my_agreement"]) if session_id else False,
            "status": r["status"] or "received",
            "created_at": r["created_at"],
        }
        for r in rows
    ]

    return {
        "items": items,
        "total": total_row["n"],
        "has_more": offset + len(rows) < total_row["n"],
    }


@router.post("/{submission_id}/agree")
async def agree(submission_id: str, session: dict = Depends(require_session)):
    pool = get_pool()
    sub_row = await pool.fetchrow("SELECT session_id FROM submissions WHERE id = $1", submission_id)
    if sub_row is None:
        raise HTTPException(status_code=404, detail={"error": "not_found"})
    if str(sub_row["session_id"]) == str(session["id"]):
        raise HTTPException(status_code=400, detail={"error": "cannot_agree_own_submission"})

    existing = await pool.fetchrow(
        "SELECT id FROM agreements WHERE submission_id = $1 AND session_id = $2", submission_id, session["id"]
    )

    if existing:
        await pool.execute("DELETE FROM agreements WHERE id = $1", existing["id"])
        agreed = False
    else:
        await pool.execute(
            "INSERT INTO agreements (submission_id, session_id) VALUES ($1, $2)", submission_id, session["id"]
        )
        agreed = True

    count_row = await pool.fetchrow("SELECT COUNT(*) AS n FROM agreements WHERE submission_id = $1", submission_id)

    await invalidate_recommendation_cache(session["id"])

    return {"agreed": agreed, "new_count": count_row["n"]}
