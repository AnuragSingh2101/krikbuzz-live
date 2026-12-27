/**
 * AI Module - Gemini-powered cricket features
 *
 * Exports all AI services and configuration flags for use by the backend.
 */

export {
  generateBallCommentary,
  askQuestion,
  generateInningsSummary,
  type InningsStatsContext,
} from "./ai-provider.js";

import { DEFAULT_GEMINI_MODEL, getGeminiApiKey, getGeminiModelName } from "./gemini.config.js";

export const GEMINI_API_KEY = getGeminiApiKey() ?? "";
export const GEMINI_MODEL = getGeminiModelName();
export { DEFAULT_GEMINI_MODEL };

export function isGeminiConfigured(): boolean {
  return Boolean(GEMINI_API_KEY && GEMINI_MODEL);
}

export const AI_COMMENTARY_ENABLED = process.env.AI_COMMENTARY_ENABLED !== "false";
export const AI_QA_ENABLED = process.env.AI_QA_ENABLED !== "false";
export const AI_SUMMARY_ENABLED = process.env.AI_SUMMARY_ENABLED !== "false";

export type { ModerationResult, ModerationCategory } from "../utils/moderation.js";
