import { Router } from "express";
import { pool } from "../db.js";
import { redis } from "../redisClient.js";
import { requireSession } from "../middleware/auth.js";
import { getRecommendations } from "../ai/aiEngine.js";

const router = Router();
const CACHE_TTL_SECONDS = 4 * 60 * 60; // 4 hours, per ai-engine-spec.md Module 2

async function buildProfile(session) {
  const { rows: themeRows } = await pool.query(
    `SELECT ai_themes FROM submissions
     WHERE session_id = $1 AND ai_themes IS NOT NULL
     ORDER BY created_at DESC LIMIT 10`,
    [session.id]
  );
  const submission_themes = Array.from(new Set(themeRows.flatMap((r) => r.ai_themes || [])));

  const { rows: agreedRows } = await pool.query(
    `SELECT DISTINCT s.category FROM agreements a
     JOIN submissions s ON s.id = a.submission_id
     WHERE a.session_id = $1`,
    [session.id]
  );
  const agreed_categories = agreedRows.map((r) => r.category);

  const { rows: catCountRows } = await pool.query(
    `SELECT category, COUNT(*)::int AS n FROM submissions WHERE session_id = $1
     GROUP BY category ORDER BY n DESC LIMIT 1`,
    [session.id]
  );
  const top_category = catCountRows[0]?.category || null;

  const { rows: countRows } = await pool.query(
    "SELECT COUNT(*)::int AS n FROM submissions WHERE session_id = $1",
    [session.id]
  );

  return {
    role_group: session.role_group,
    lang_pref: session.lang_pref,
    submission_themes,
    agreed_categories,
    top_category,
    submission_count: countRows[0].n,
  };
}

router.get("/", requireSession, async (req, res, next) => {
  try {
    const cacheKey = `rec:${req.session.id}`;
    let cached = null;
    try {
      const raw = await redis.get(cacheKey);
      if (raw) cached = JSON.parse(raw);
    } catch (err) {
      console.error("[recommendations] redis read failed:", err.message);
    }

    if (cached) {
      return res.json(cached);
    }

    const profile = await buildProfile(req.session);
    const { rows: opportunityRows } = await pool.query(
      `SELECT id, title, description, category, target_roles, date_from, date_to,
              location, organiser, estimated_time_minutes, url
       FROM opportunities
       WHERE is_active = TRUE AND (date_to IS NULL OR date_to > NOW())`
    );

    const aiResult = await getRecommendations({ profile, opportunities: opportunityRows });

    const byId = new Map(opportunityRows.map((o) => [o.id, o]));
    const recommendations = (aiResult.recommendations || [])
      .filter((r) => byId.has(r.opportunity_id))
      .map((r) => ({
        opportunity: byId.get(r.opportunity_id),
        relevance_score: r.relevance_score,
        reason: r.reason,
      }));

    // Log recommendation events for quality tracking (ai-engine-spec.md Module 2).
    for (const r of recommendations) {
      pool
        .query(
          `INSERT INTO recommendation_events (session_id, opportunity_id, relevance_score, reason_text)
           VALUES ($1, $2, $3, $4)`,
          [req.session.id, r.opportunity.id, r.relevance_score, r.reason]
        )
        .catch((e) => console.error("[recommendations] failed to log event:", e.message));
    }

    const cacheExpiresAt = new Date(Date.now() + CACHE_TTL_SECONDS * 1000).toISOString();
    const payload = {
      recommendations,
      message: aiResult.message,
      cache_expires_at: cacheExpiresAt,
      ai_source: aiResult.source,
    };

    try {
      await redis.set(cacheKey, JSON.stringify(payload), { EX: CACHE_TTL_SECONDS });
    } catch (err) {
      console.error("[recommendations] redis write failed:", err.message);
    }

    res.json(payload);
  } catch (err) {
    next(err);
  }
});

router.post("/:id/click", requireSession, async (req, res, next) => {
  try {
    await pool.query(
      `UPDATE recommendation_events SET clicked = TRUE, clicked_at = NOW()
       WHERE session_id = $1 AND opportunity_id = $2 AND shown_at = (
         SELECT MAX(shown_at) FROM recommendation_events WHERE session_id = $1 AND opportunity_id = $2
       )`,
      [req.session.id, req.params.id]
    );
    res.json({ recorded: true });
  } catch (err) {
    next(err);
  }
});

export async function invalidateRecommendationCache(sessionId) {
  try {
    await redis.del(`rec:${sessionId}`);
  } catch (err) {
    console.error("[recommendations] cache invalidation failed:", err.message);
  }
}

export default router;
