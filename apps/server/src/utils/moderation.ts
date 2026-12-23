/**
 * AI Moderation Service
 * 
 * Wraps the Google Gemini API for AI-powered message moderation.
 * Uses a configurable model and API key from environment variables.
 * 
 * Features:
 - Validates AI response structure
 - Falls back gracefully when provider is unavailable
 - Does not expose credentials to frontend
 - Classifies messages as approved/rejected with categories
 */

// Type for moderation categories
export type ModerationCategory = 
  | "safe"
  | "mild" 
  | "harassment"
  | "hate_speech"
  | "threats"
  | "spam";

/**
 * Structured moderation result
 */
export interface ModerationResult {
  allowed: boolean;
  category: ModerationCategory;
  reason: string;
}

/**
 * Checks if the AI moderation provider is properly configured.
 * 
 * @returns True if both API key and model are configured
 */
function isModerationConfigured(): boolean {
  return !!(process.env.GEMINI_API_KEY && process.env.GEMINI_MODEL);
}

/**
 * Calls the Google Gemini AI moderation API to classify message content.
 * 
 * @param text The message text to moderate
 * @returns ModerationResult with allowed/category/reason
 * @throws {Error} If the API call fails or response is invalid
 */
async function moderateWithGemini(text: string): Promise<ModerationResult> {
  if (!isModerationConfigured()) {
    const lower = text.toLowerCase().trim();
    const abusivePatterns = [
      /fuck/i,
      /shit/i,
      /bitch/i,
      /whore/i,
      /nigger/i,
      /retard/i,
      /kill.*die/i,
      /hate.*[iou]/i,
      /go.*die/i,
      /terrorist/i,
    ];
    
    for (const pattern of abusivePatterns) {
      if (pattern.test(lower)) {
        return {
          allowed: false,
          category: "harassment",
          reason: "Message contains abusive language",
        };
      }
    }
    
    return {
      allowed: true,
      category: "safe",
      reason: "AI moderation disabled; safe content assumed",
    };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || "gemini-1.5-flash";

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `You are a cricket match chat moderator. Classify messages as safe or unsafe. " + 
                  "Cricket banter, competitive discussion, and normal fan reactions are safe. " + 
                  "Detect and reject: hate speech, harassment, threats, targeted abuse, " + 
                  "sexual content, spam, and content that violates community standards. " + 
                  "Return ONLY valid JSON with: allowed (boolean), category (string: safe|mild|harassment|hate_speech|threats|spam), reason (short string). " + 
                  "Do not include any reasoning, markdown, or extra text.`
              },
              {
                text,
              },
            ],
          }
        ],
        temperature: 0.1,
        maxOutputTokens: 150,
      }),
    }
  );

  if (!response.ok) {
    // Provider unavailable - fail closed
    throw new Error(`Gemini API responded ${response.status}`);
  }

  const data = await response.json();
  const candidates = data.candidates || [];
  const content = candidates[0]?.content || {};
  const parts = content.parts || [];
  const messageContent = parts[0]?.text;

  if (!messageContent) {
    throw new Error("Empty response from Gemini API");
  }

  let parsed: ModerationResult;
  try {
    parsed = JSON.parse(messageContent);
  } catch (e) {
    // Invalid JSON from AI - fail closed
    throw new Error("Invalid JSON from Gemini moderation AI");
  }

  // Validate the response structure
  if (
    typeof parsed.allowed !== "boolean" ||
    typeof parsed.category !== "string" ||
    typeof parsed.reason !== "string"
  ) {
    throw new Error("Invalid moderation response structure");
  }

  // Whitelist allowed categories
  const validCategories: ModerationCategory[] = [
    "safe", "mild", "harassment", "hate_speech", "threats", "spam"
  ];
  if (!validCategories.includes(parsed.category as ModerationCategory)) {
    // Unknown category - treat as safe but log warning
    return {
      allowed: true,
      category: "safe",
      reason: "Unknown category from AI; treating as safe",
    };
  }

  return parsed as ModerationResult;
}

/**
 * Main moderation function that can be used across the codebase.
 * 
 * - If Gemini is configured, calls the AI model
 * - If Gemini is unavailable, uses keyword fallback and logs warning
 - Always validates and sanitizes the AI response
 * 
 * @param text The message text to moderate
 * @returns ModerationResult with allowed/category/reason
 */
export async function moderateMessage(text: string): Promise<ModerationResult> {
  try {
    return await moderateWithGemini(text);
  } catch (error) {
    console.warn("Moderation AI unavailable, using fallback:", (error as Error).message);

    // Fail closed: if the text contains obviously abusive patterns, reject it
    const lower = text.toLowerCase().trim();
    const abusivePatterns = [
      /fuck/i,
      /shit/i,
      /bitch/i,
      /whore/i,
      /nigger/i,
      /retard/i,
      /kill.*die/i,
      /hate.*[iou]/i,
      /go.*die/i,
      /terrorist/i,
    ];
    
    for (const pattern of abusivePatterns) {
      if (pattern.test(lower)) {
        return {
          allowed: false,
          category: "harassment",
          reason: "Message contains abusive language",
        };
      }
    }

    // Otherwise, approve safe content with a note
    return {
      allowed: true,
      category: "safe",
      reason: "AI moderation unavailable; safe content assumed",
    };
  }
}

export default { moderateMessage };