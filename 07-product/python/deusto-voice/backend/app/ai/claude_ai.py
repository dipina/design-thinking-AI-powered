"""Optional Claude API calls for the four NLP modules. Only used when
ANTHROPIC_API_KEY is configured (see engine.py). Every function falls back
to the local heuristic implementation on any API error, so a bad key or an
outage never breaks submission or recommendation flows.
"""
import json
from pathlib import Path

import httpx

from app.config import ANTHROPIC_API_KEY, ANTHROPIC_MODEL
from app.ai import local_ai

_PROMPTS_PATH = Path(__file__).parent / "prompts.json"
_PROMPTS = json.loads(_PROMPTS_PATH.read_text(encoding="utf-8"))

API_URL = "https://api.anthropic.com/v1/messages"


def claude_enabled() -> bool:
    return bool(ANTHROPIC_API_KEY)


async def _call_claude(system: str, user_content: str, max_tokens: int = 500) -> str:
    async with httpx.AsyncClient(timeout=30.0) as client:
        res = await client.post(
            API_URL,
            headers={
                "Content-Type": "application/json",
                "x-api-key": ANTHROPIC_API_KEY,
                "anthropic-version": "2023-06-01",
            },
            json={
                "model": ANTHROPIC_MODEL,
                "max_tokens": max_tokens,
                "system": system,
                "messages": [{"role": "user", "content": user_content}],
            },
        )
        if res.status_code >= 400:
            raise RuntimeError(f"Claude API error {res.status_code}: {res.text}")
        data = res.json()
        for block in data.get("content", []):
            if block.get("type") == "text":
                return block.get("text", "")
        return ""


def _parse_json_safe(text: str) -> dict:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.split("\n", 1)[1] if "\n" in cleaned else cleaned
        if cleaned.endswith("```"):
            cleaned = cleaned[: -3]
    cleaned = cleaned.strip()
    return json.loads(cleaned)


async def claude_process_submission(raw_text: str, lang: str, role_group: str, category_hint: str) -> dict:
    try:
        user_content = json.dumps({
            "raw_text": raw_text, "lang": lang, "role_group": role_group, "category_hint": category_hint,
        })
        text = await _call_claude(_PROMPTS["submission_processor"]["system"], user_content, 400)
        parsed = _parse_json_safe(text)
        parsed["source"] = "claude"
        return parsed
    except Exception as err:
        print(f"[ai] Claude submission processing failed, falling back to local: {err}")
        return local_ai.local_process_submission(raw_text, category_hint)


async def claude_moderate(text: str) -> dict:
    try:
        result = await _call_claude(_PROMPTS["moderation"]["system"], text, 150)
        parsed = _parse_json_safe(result)
        parsed["source"] = "claude"
        return parsed
    except Exception as err:
        print(f"[ai] Claude moderation failed, falling back to local: {err}")
        return local_ai.local_moderate(text)


async def claude_recommend(profile: dict, opportunities: list[dict]) -> dict:
    try:
        # Opportunities carry datetime objects (asyncpg); make them JSON-safe.
        safe_opps = [
            {**o, "date_from": o["date_from"].isoformat() if o.get("date_from") else None,
             "date_to": o["date_to"].isoformat() if o.get("date_to") else None}
            for o in opportunities
        ]
        user_content = json.dumps({"profile": profile, "opportunities": safe_opps})
        text = await _call_claude(_PROMPTS["recommendation_engine"]["system"], user_content, 600)
        parsed = _parse_json_safe(text)
        return {
            "recommendations": parsed.get("recommendations", []),
            "message": parsed.get("message"),
            "source": "claude",
        }
    except Exception as err:
        print(f"[ai] Claude recommendations failed, falling back to local: {err}")
        return local_ai.local_recommend(profile, opportunities)


async def claude_draft_response(
    submission_text: str, category: str, ai_themes, responsible_team: str,
    action_status: str, known_context: str, lang: str,
) -> str:
    try:
        user_content = json.dumps({
            "submission_text": submission_text, "category": category, "ai_themes": ai_themes,
            "responsible_team": responsible_team, "action_status": action_status,
            "known_context": known_context, "lang": lang,
        })
        text = await _call_claude(_PROMPTS["response_draft"]["system"], user_content, 400)
        return text.strip()
    except Exception as err:
        print(f"[ai] Claude draft failed, falling back to local: {err}")
        return local_ai.local_draft_response(submission_text, category, responsible_team, action_status, known_context, lang)
