import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { localProcessSubmission, localModerate, localRecommend, localDraftResponse } from "./local.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const prompts = JSON.parse(fs.readFileSync(path.join(__dirname, "prompts.json"), "utf-8"));

const API_URL = "https://api.anthropic.com/v1/messages";
const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6";

function apiKey() {
  return process.env.ANTHROPIC_API_KEY;
}

export function claudeEnabled() {
  return Boolean(apiKey());
}

async function callClaude(system, userContent, maxTokens = 500) {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey(),
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: userContent }],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Claude API error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const textBlock = data.content?.find((b) => b.type === "text");
  return textBlock ? textBlock.text : "";
}

function parseJsonSafe(text) {
  const cleaned = text.trim().replace(/^```(json)?/i, "").replace(/```$/, "").trim();
  return JSON.parse(cleaned);
}

export async function claudeProcessSubmission({ raw_text, lang, role_group, category_hint }) {
  try {
    const userContent = JSON.stringify({ raw_text, lang, role_group, category_hint });
    const text = await callClaude(prompts.submission_processor.system, userContent, 400);
    const parsed = parseJsonSafe(text);
    return { ...parsed, source: "claude" };
  } catch (err) {
    console.error("[ai] Claude submission processing failed, falling back to local:", err.message);
    return localProcessSubmission({ raw_text, category_hint });
  }
}

export async function claudeModerate(text) {
  try {
    const result = await callClaude(prompts.moderation.system, text, 150);
    const parsed = parseJsonSafe(result);
    return { ...parsed, source: "claude" };
  } catch (err) {
    console.error("[ai] Claude moderation failed, falling back to local:", err.message);
    return localModerate(text);
  }
}

export async function claudeRecommend({ profile, opportunities }) {
  try {
    const userContent = JSON.stringify({ profile, opportunities });
    const text = await callClaude(prompts.recommendation_engine.system, userContent, 600);
    const parsed = parseJsonSafe(text);
    return { recommendations: parsed.recommendations || [], message: parsed.message, source: "claude" };
  } catch (err) {
    console.error("[ai] Claude recommendations failed, falling back to local:", err.message);
    return localRecommend({ profile, opportunities });
  }
}

export async function claudeDraftResponse(input) {
  try {
    const userContent = JSON.stringify(input);
    const text = await callClaude(prompts.response_draft.system, userContent, 400);
    return text.trim();
  } catch (err) {
    console.error("[ai] Claude draft failed, falling back to local:", err.message);
    return localDraftResponse(input);
  }
}
