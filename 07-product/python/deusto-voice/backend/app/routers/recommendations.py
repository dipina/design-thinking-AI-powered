import json

from fastapi import APIRouter, Depends, Request

from app.db import get_pool
from app.redis_client import get_redis
from app.deps import require_session
from app.ai import engine as ai_engine

router = APIRouter()

CACHE_TTL_SECONDS = 4 * 60 * 60  # 4 hours, per ai-engine-spec.md Module 2


def _json_default(obj):
    if hasattr(obj, "isoformat"):
        return obj.isoformat()
    return str(obj)


async def _build_profile(session: dict) -> dict:
    pool = get_pool()
    theme_rows = await pool.fetch(
        """SELECT ai_themes FROM submissions
           WHERE session_id = $1 AND ai_themes IS NOT NULL
           ORDER BY created_at DESC LIMIT 10""",
        session["id"],
    )
    submission_themes: list[str] = []
    for row in theme_rows:
        for theme in (row["ai_themes"] or []):
            if theme not in submission_themes:
                submission_themes.append(theme)

    agreed_rows = await pool.fetch(
        """SELECT DISTINCT s.category FROM agreements a
           JOIN submissions s ON s.id = a.submission_id
           WHERE a.session_id = $1""",
        session["id"],
    )
    agreed_categories = [row["category"] for row in agreed_rows]

    top_category_row = await pool.fetchrow(
        """SELECT category, COUNT(*) AS n FROM submissions WHERE session_id = $1
           GROUP BY category ORDER BY n DESC LIMIT 1""",
        session["id"],
    )
    top_category = top_category_row["category"] if top_category_row else None

    count_row = await pool.fetchrow("SELECT COUNT(*) AS n FROM submissions WHERE session_id = $1", session["id"])

    return {
        "role_group": session["role_group"],
        "lang_pref": session["lang_pref"],
        "submission_themes": submission_themes,
        "agreed_categories": agreed_categories,
        "top_category": top_category,
        "submission_count": count_row["n"],
    }


@router.get("")
async def list_recommendations(session: dict = Depends(require_session)):
    redis = get_redis()
    cache_key = f"rec:{session['id']}"

    try:
        cached = await redis.get(cache_key)
        if cached:
            return json.loads(cached)
    except Exception as err:
        print(f"[recommendations] redis read failed: {err}")

    pool = get_pool()
    profile = await _build_profile(session)
    opportunity_rows = await pool.fetch(
        """SELECT id, title, description, category, target_roles, date_from, date_to,
                  location, organiser, estimated_time_minutes, url
           FROM opportunities
           WHERE is_active = TRUE AND (date_to IS NULL OR date_to > NOW())"""
    )
    opportunities = [dict(r) for r in opportunity_rows]
    for o in opportunities:
        o["id"] = str(o["id"])

    ai_result = await ai_engine.get_recommendations(profile, opportunities)

    by_id = {o["id"]: o for o in opportunities}
    recommendations = []
    for r in ai_result.get("recommendations", []):
        opp_id = str(r.get("opportunity_id"))
        if opp_id in by_id:
            recommendations.append({
                "opportunity": by_id[opp_id],
                "relevance_score": r.get("relevance_score"),
                "reason": r.get("reason"),
            })

    # Log recommendation events for quality tracking (ai-engine-spec.md Module 2).
    for r in recommendations:
        try:
            await pool.execute(
                """INSERT INTO recommendation_events (session_id, opportunity_id, relevance_score, reason_text)
                   VALUES ($1, $2, $3, $4)""",
                session["id"], r["opportunity"]["id"], r["relevance_score"], r["reason"],
            )
        except Exception as err:
            print(f"[recommendations] failed to log event: {err}")

    import datetime
    cache_expires_at = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(seconds=CACHE_TTL_SECONDS)).isoformat()
    payload = {
        "recommendations": recommendations,
        "message": ai_result.get("message"),
        "cache_expires_at": cache_expires_at,
        "ai_source": ai_result.get("source"),
    }

    try:
        await redis.set(cache_key, json.dumps(payload, default=_json_default), ex=CACHE_TTL_SECONDS)
    except Exception as err:
        print(f"[recommendations] redis write failed: {err}")

    return json.loads(json.dumps(payload, default=_json_default))


@router.post("/{opportunity_id}/click")
async def click_recommendation(opportunity_id: str, session: dict = Depends(require_session)):
    pool = get_pool()
    await pool.execute(
        """UPDATE recommendation_events SET clicked = TRUE, clicked_at = NOW()
           WHERE session_id = $1 AND opportunity_id = $2 AND shown_at = (
             SELECT MAX(shown_at) FROM recommendation_events WHERE session_id = $1 AND opportunity_id = $2
           )""",
        session["id"], opportunity_id,
    )
    return {"recorded": True}


async def invalidate_recommendation_cache(session_id) -> None:
    try:
        redis = get_redis()
        await redis.delete(f"rec:{session_id}")
    except Exception as err:
        print(f"[recommendations] cache invalidation failed: {err}")
