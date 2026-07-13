// Facade over the two NLP backends. Everything in Deusto Voice works with
// zero external calls (local.js). If ANTHROPIC_API_KEY is set, the four
// specialised NLP tasks from ai-engine-spec.md (submission understanding,
// moderation, recommendation reasoning, response drafting) are upgraded to
// use Claude, with automatic fallback to the local implementation on any
// API error so the platform never breaks because of a network/API issue.

import { localProcessSubmission, localModerate, localRecommend, localDraftResponse } from "./local.js";
import { claudeEnabled, claudeProcessSubmission, claudeModerate, claudeRecommend, claudeDraftResponse } from "./claude.js";

export function aiMode() {
  return claudeEnabled() ? "claude" : "local";
}

export async function processSubmission({ raw_text, lang, role_group, category_hint }) {
  if (claudeEnabled()) {
    return claudeProcessSubmission({ raw_text, lang, role_group, category_hint });
  }
  return localProcessSubmission({ raw_text, category_hint });
}

export async function moderateContent(text) {
  if (claudeEnabled()) {
    return claudeModerate(text);
  }
  return localModerate(text);
}

export async function getRecommendations({ profile, opportunities }) {
  if (claudeEnabled()) {
    return claudeRecommend({ profile, opportunities });
  }
  return localRecommend({ profile, opportunities });
}

export async function draftResponse(input) {
  if (claudeEnabled()) {
    return claudeDraftResponse(input);
  }
  return localDraftResponse(input);
}
