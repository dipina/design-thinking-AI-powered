from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.config import SUBMISSION_DAILY_LIMIT
from app.db import get_pool
from app.deps import require_session
from app.ai import engine as ai_engine
from app.routers.recommendations import invalidate_recommendation_cache

router = APIRouter()

VALID_CATEGORIES = ["spaces", "teaching", "services", "digital", "campus_life", "other"]


class SubmissionBody(BaseModel):
    category: str
    raw_text: str
    context_text: str | None = None
    lang: str | None = None


@router.post("")
async def create_submission(body: SubmissionBody, session: dict = Depends(require_session)):
    if body.category not in VALID_CATEGORIES:
        raise HTTPException(status_code=400, detail={"error": "invalid_category", "allowed": VALID_CATEGORIES})
    text = (body.raw_text or "").strip()
    if len(text) < 5 or len(body.raw_text) > 1000:
        raise HTTPException(status_code=400, detail={"error": "invalid_raw_text", "message": "raw_text must be 5–1000 characters"})

    pool = get_pool()

    # Rate limit: N submissions per session per rolling 24h.
    count_row = await pool.fetchrow(
        "SELECT COUNT(*) AS n FROM submissions WHERE session_id = $1 AND created_at > NOW() - INTERVAL '24 hours'",
        session["id"],
    )
    if count_row["n"] >= SUBMISSION_DAILY_LIMIT:
        raise HTTPException(status_code=429, detail={"error": "rate_limited", "message": f"Max {SUBMISSION_DAILY_LIMIT} submissions per 24h."})

    # Module 4: content moderation pre-screen, fires before submission processing.
    moderation = await ai_engine.moderate_content(body.raw_text)

    # Module 1: submission NLP processing.
    ai_result = None
    try:
        ai_result = await ai_engine.process_submission(
            raw_text=body.raw_text,
            lang=body.lang or session["lang_pref"],
            role_group=session["role_group"],
            category_hint=body.category,
        )
    except Exception as err:
        print(f"[submissions] AI processing failed, storing with hint only: {err}")

    row = await pool.fetchrow(
        """INSERT INTO submissions
            (session_id, category, raw_text, context_text, ai_cleaned_text, ai_category,
             ai_category_confidence, ai_sentiment, ai_urgency, ai_themes, ai_is_question,
             ai_processed, ai_processed_at, ai_source, moderation_flagged, moderation_reason, lang)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12, CASE WHEN $12 THEN NOW() ELSE NULL END,$13,$14,$15,$16)
           RETURNING id, category, created_at""",
        session["id"],
        body.category,
        text,
        body.context_text,
        ai_result["cleaned_text"] if ai_result else None,
        ai_result["category"] if ai_result else None,
        ai_result["category_confidence"] if ai_result else None,
        ai_result["sentiment"] if ai_result else None,
        ai_result["urgency"] if ai_result else None,
        ai_result["themes"] if ai_result else None,
        ai_result["is_question"] if ai_result else None,
        bool(ai_result),
        ai_result["source"] if ai_result else "local",
        not moderation["is_appropriate"],
        None if moderation["is_appropriate"] else moderation["flag_reason"],
        body.lang or session["lang_pref"],
    )
    submission_id = row["id"]
    category = row["category"]

    # Apply AI category override when confidence is high enough (technical-spec.md §7a).
    if ai_result and ai_result.get("category") and ai_result.get("category_confidence", 0) > 0.85 and ai_result["category"] != category:
        await pool.execute("UPDATE submissions SET category = $1 WHERE id = $2", ai_result["category"], submission_id)
        category = ai_result["category"]

    status_row = await pool.fetchrow(
        "SELECT status, sla_deadline FROM submission_current_status WHERE submission_id = $1", submission_id
    )
    count_in_category = await pool.fetchrow("SELECT COUNT(*) AS n FROM submissions WHERE category = $1", category)

    await invalidate_recommendation_cache(session["id"])

    return {
        "id": str(submission_id),
        "status": status_row["status"] if status_row else "received",
        "sla_deadline": status_row["sla_deadline"] if status_row else None,
        "community_count_in_category": count_in_category["n"],
        "ai_processing": "done" if ai_result else "queued",
        "moderation_flagged": not moderation["is_appropriate"],
    }


@router.get("/mine")
async def my_submissions(session: dict = Depends(require_session)):
    pool = get_pool()
    rows = await pool.fetch(
        """SELECT s.id, s.category, s.raw_text, s.ai_cleaned_text, s.created_at, s.ai_urgency,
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
           ORDER BY s.created_at DESC""",
        session["id"],
    )

    return {
        "submissions": [
            {
                "id": str(row["id"]),
                "category": row["category"],
                "cleaned_text": row["ai_cleaned_text"] or row["raw_text"],
                "created_at": row["created_at"],
                "status": row["status"] or "received",
                "responsible_team": row["responsible_team"],
                "sla_deadline": row["sla_deadline"],
                "agreement_count": row["agreement_count"],
                "urgency": row["ai_urgency"],
                "themes": row["ai_themes"],
                "flagged": row["moderation_flagged"],
                "response": {"text": row["response_text"], "created_at": row["response_at"]} if row["response_text"] else None,
            }
            for row in rows
        ]
    }


@router.get("/{submission_id}")
async def submission_detail(submission_id: str, session: dict = Depends(require_session)):
    pool = get_pool()
    row = await pool.fetchrow(
        """SELECT s.*, st.status, st.responsible_team, st.sla_deadline,
                  COALESCE(ac.agreement_count, 0) AS agreement_count
           FROM submissions s
           LEFT JOIN submission_current_status st ON st.submission_id = s.id
           LEFT JOIN submission_agreement_counts ac ON ac.submission_id = s.id
           WHERE s.id = $1 AND s.session_id = $2""",
        submission_id, session["id"],
    )
    if row is None:
        raise HTTPException(status_code=404, detail={"error": "not_found"})

    responses = await pool.fetch(
        "SELECT response_text, created_at FROM responses WHERE submission_id = $1 AND is_public = TRUE ORDER BY created_at DESC",
        submission_id,
    )

    return {
        "id": str(row["id"]),
        "category": row["category"],
        "raw_text": row["raw_text"],
        "cleaned_text": row["ai_cleaned_text"],
        "context_text": row["context_text"],
        "created_at": row["created_at"],
        "status": row["status"] or "received",
        "responsible_team": row["responsible_team"],
        "sla_deadline": row["sla_deadline"],
        "agreement_count": row["agreement_count"],
        "themes": row["ai_themes"],
        "urgency": row["ai_urgency"],
        "sentiment": row["ai_sentiment"],
        "responses": [dict(r) for r in responses],
    }
