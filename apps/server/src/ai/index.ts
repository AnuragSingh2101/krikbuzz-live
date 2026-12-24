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

export const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-1.5-flash";

export function isGeminiConfigured(): boolean {
  return Boolean(GEMINI_API_KEY && GEMINI_MODEL);
}

export const AI_COMMENTARY_ENABLED = process.env.AI_COMMENTARY_ENABLED !== "false";
export const AI_QA_ENABLED = process.env.AI_QA_ENABLED !== "false";
export const AI_SUMMARY_ENABLED = process.env.AI_SUMMARY_ENABLED !== "false";

export type { ModerationResult, ModerationCategory } from "../utils/moderation.js";
