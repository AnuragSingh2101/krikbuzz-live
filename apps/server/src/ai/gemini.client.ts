/**
 * Gemini Client — Official @google/genai SDK (single reusable client)
 *
 * Reads GEMINI_API_KEY and GEMINI_MODEL from environment variables.
 * Never exposes secrets or logs raw API keys.
 */

import { GoogleGenAI } from "@google/genai";
import { getGeminiApiKey, getGeminiModelName } from "./gemini.config.js";

export type ModerationCategory =
  | "safe"
  | "mild"
  | "harassment"
  | "hate_speech"
  | "threats"
  | "spam";

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

export function getGeminiModel(): string {
  return getGeminiModelName();
}

export async function callGemini(
  prompt: string,
  temperature: number = 0.1,
  maxOutputTokens: number = 150
): Promise<string> {
  const client = getGeminiClient();
  if (!client) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);

  try {
    const response = await client.models.generateContent({
      model: getGeminiModel(),
      contents: prompt,
      config: {
        temperature,
        maxOutputTokens,
        abortSignal: controller.signal,
      },
    });

    const text = response.text?.trim();
    if (!text) {
      throw new Error("Empty response from Gemini API");
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

export function buildCommentaryPrompt(
  matchId: string,
  ballSeq: number,
  innings: number,
  overNumber: number,
  ballNumber: number,
  batter?: string | null,
  bowler?: string | null,
  runs?: number,
  extras?: number,
  eventType?: string | null,
  currentScore?: { runs: number; wickets: number; overs: string },
  wicketsFallen?: number
): string {
  const lines: string[] = [
    "You are a cricket commentary generator for a live match.",
    "Generate ONE concise, natural-sentence commentary line for this delivery.",
    "CRITICAL: Answer ONLY using data provided below — never invent scores, players, statistics, partnerships, or match events not present in the data.",
    "",
    "MATCH CONTEXT:",
    `- Match ID: ${matchId}`,
    `- Delivery seq: ${ballSeq}`,
    `- Innings: ${innings}`,
    `- Over: ${overNumber}.${ballNumber}`,
  ];

  if (batter) lines.push(`- Batter: ${batter}`);
  if (bowler) lines.push(`- Bowler: ${bowler}`);
  if (runs !== undefined) {
    lines.push(`- Total runs on delivery: ${runs} (extras: ${extras ?? 0})`);
  }
  if (eventType) lines.push(`- Event type: ${eventType}`);
  if (currentScore) {
    lines.push(
      `- Current score: ${currentScore.runs}/${currentScore.wickets} (${currentScore.overs} ov)`
    );
  }
  if (wicketsFallen !== undefined) {
    lines.push(`- Wickets fallen: ${wicketsFallen}`);
  }

  lines.push("", "Respond with exactly ONE short cricket commentary sentence.");
  return lines.join("\n");
}

export function generateFallbackCommentary(
  _innings: number,
  overNumber: number,
  ballNumber: number,
  runs?: number | null,
  eventType?: string | null
): string {
  if (eventType === "dot") return `Over ${overNumber}.${ballNumber}: dot ball.`;
  if (eventType === "single") return `Over ${overNumber}.${ballNumber}: single taken.`;
  if (eventType === "four") return `Over ${overNumber}.${ballNumber}: four to the boundary!`;
  if (eventType === "six") return `Over ${overNumber}.${ballNumber}: six over the ropes!`;
  if (eventType === "wicket" || eventType === "bowled" || eventType === "caught") {
    return `Over ${overNumber}.${ballNumber}: wicket falls!`;
  }
  if (eventType === "wide") return `Over ${overNumber}.${ballNumber}: wide, 1 extra run.`;
  if (eventType === "no-ball") return `Over ${overNumber}.${ballNumber}: no-ball, 1 extra run.`;
  if (eventType === "bye") return `Over ${overNumber}.${ballNumber}: bye.`;
  if (eventType === "leg-bye") return `Over ${overNumber}.${ballNumber}: leg-bye.`;
  if (runs !== undefined && runs !== null && runs > 0) {
    return `Over ${overNumber}.${ballNumber}: ${runs} run${runs > 1 ? "s" : ""}.`;
  }
  return `Over ${overNumber}.${ballNumber}: play continues.`;
}

export default {
  getGeminiClient,
  getGeminiModel,
  callGemini,
  buildCommentaryPrompt,
  generateFallbackCommentary,
};
