"""Facade over the two NLP backends. Everything in Deusto Voice works with
zero external calls (local_ai.py). If ANTHROPIC_API_KEY is set, the four
specialised NLP tasks from ai-engine-spec.md are upgraded to use Claude,
with automatic fallback to the local implementation on any API error.
"""
from app.ai import local_ai, claude_ai


def ai_mode() -> str:
    return "claude" if claude_ai.claude_enabled() else "local"


async def process_submission(raw_text: str, lang: str, role_group: str, category_hint: str) -> dict:
    if claude_ai.claude_enabled():
        return await claude_ai.claude_process_submission(raw_text, lang, role_group, category_hint)
    return local_ai.local_process_submission(raw_text, category_hint)


async def moderate_content(text: str) -> dict:
    if claude_ai.claude_enabled():
        return await claude_ai.claude_moderate(text)
    return local_ai.local_moderate(text)


async def get_recommendations(profile: dict, opportunities: list[dict]) -> dict:
    if claude_ai.claude_enabled():
        return await claude_ai.claude_recommend(profile, opportunities)
    return local_ai.local_recommend(profile, opportunities)


async def draft_response(
    submission_text: str, category: str, ai_themes, responsible_team: str,
    action_status: str, known_context: str, lang: str,
) -> str:
    if claude_ai.claude_enabled():
        return await claude_ai.claude_draft_response(
            submission_text, category, ai_themes, responsible_team, action_status, known_context, lang
        )
    return local_ai.local_draft_response(submission_text, category, responsible_team, action_status, known_context, lang)
