/**
 * Single source of truth for Google Gemini configuration.
 * Reads dynamically from process.env so dotenv / Render env vars are always respected.
 * Never hardcodes credentials or logs API keys.
 */

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export function getGeminiApiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key && key.length > 0 ? key : undefined;
}

export function getGeminiModelName(): string {
  const model = process.env.GEMINI_MODEL?.trim();
  return model && model.length > 0 ? model : DEFAULT_GEMINI_MODEL;
}

export const GEMINI_API_KEY = getGeminiApiKey();
export const GEMINI_MODEL = getGeminiModelName();

export function isGeminiConfigured(): boolean {
  return Boolean(getGeminiApiKey() && getGeminiModelName());
}

export function getGeminiApiUrl(): string {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error("Gemini not configured: missing GEMINI_API_KEY");
  }
  const model = getGeminiModelName();
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
}
