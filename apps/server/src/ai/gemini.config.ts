/**
 * Gemini Configuration
 * 
 * Reads API key and model from environment variables.
 * Never hardcodes credentials.
 */

export const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-1.5-flash";

export function isGeminiConfigured(): boolean {
  return !!(GEMINI_API_KEY && GEMINI_MODEL);
}

export function getGeminiApiUrl(): string {
  if (!isGeminiConfigured()) {
    throw new Error("Gemini not configured: missing GEMINI_API_KEY or GEMINI_MODEL");
  }
  return `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;
}