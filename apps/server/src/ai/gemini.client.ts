/**
 * Gemini Client - Direct fetch to Gemini API
 * 
 * Uses native fetch to call the Gemini API.
 * No external SDK dependency.
 */

// Type for moderation categories
export type ModerationCategory = 
  | "safe"
  | "mild" 
  | "harassment"
  | "hate_speech"
  | "threats"
  | "spam";

interface GeminiResponse {
  text: string;
}

export async function callGemini(
  prompt: string,
  temperature: number = 0.1,
  maxOutputTokens: number = 150
): Promise<string> {
  // Check if configured
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || "gemini-1.5-flash";
  
  if (!apiKey || !model) {
    // Return fallback
    return `Commentary: A dot ball in the current over.`;
  }

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    
    const response = await fetch(url, {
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
                text: prompt,
              },
            ],
          },
        ],
        temperature,
        maxOutputTokens,
      }),
    });

    if (!response.ok) {
      return `Commentary: Play continues.`;
    }

    const data = await response.json();
    
    const candidates = data.candidates || [];
    if (candidates.length === 0) {
      return `Commentary: Play continues.`;
    }

    const content = candidates[0].content || {};
    const parts = content.parts || [];
    if (parts.length === 0) {
      return `Commentary: Play continues.`;
    }

    const text = parts[0].text;
    if (!text) {
      return `Commentary: Play continues.`;
    }

    return text.trim();
  } catch (error) {
    return `Commentary: Play continues.`;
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
  const lines: string[] = [];
  
  lines.push("You are a cricket commentary generator for a live match.");
  lines.push("Generate ONE concise, natural-sentence commentary line per delivery.");
  lines.push("CRITICAL: Answer ONLY using data provided below - never invent scores,");
  lines.push("players, statistics, or match events not present in the data.");
  lines.push("If data is insufficient, say 'A dot ball' or 'A routine delivery'.");
  lines.push("Never mention player names not in the data.");
  lines.push("Never invent partnerships, previous matches, or tournament standings.");
  lines.push("Keep it to ONE sentence maximum.");
  lines.push("");
  
  lines.push("MATCH CONTEXT:");
  lines.push(`- Match ID: ${matchId}`);
  lines.push(`- Innings: ${innings}`);
  lines.push(`- Over: ${overNumber}.${ballNumber - 1}`);
  lines.push(`- Ball: ${ballNumber}`);
  
  if (batter) {
    lines.push(`- Batter: ${batter}`);
  }
  if (bowler) {
    lines.push(`- Bowler: ${bowler}`);
  }
  
  if (runs !== undefined) {
    const totalRuns = (extras || 0) + (runs || 0);
    lines.push(`- Runs scored: ${totalRuns} (${runs} runs + ${extras || 0} extras)`);
  }
  if (eventType) {
    lines.push(`- Event type: ${eventType}`);
  }
  if (currentScore) {
    lines.push(`- Current score: ${currentScore.runs}/${currentScore.wickets} (${currentScore.overs})`);
  }
  if (wicketsFallen !== undefined) {
    lines.push(`- Wickets fallen: ${wicketsFallen}`);
  }
  
  lines.push("");
  lines.push("DELIVERY DATA:");
  
  if (eventType === "dot") {
    lines.push("- Dot ball: no runs, legal delivery");
  } else if (eventType === "single") {
    lines.push("- Single: 1 run, legal delivery");
  } else if (eventType === "four") {
    lines.push("- Four: boundary");
  } else if (eventType === "six") {
    lines.push("- Six: 6 runs, boundary");
  } else if (eventType === "wide") {
    lines.push("- Wide: illegal delivery, 1 extra run");
  } else if (eventType === "no-ball") {
    lines.push("- No-ball: illegal delivery, 1 extra run");
  } else if (eventType === "bye") {
    lines.push("- Bye: leg byes, 1+ runs");
  } else if (eventType === "leg-bye") {
    lines.push("- Leg-bye: bat evades ball, 1+ runs");
  }
  
  if (runs !== undefined) {
    lines.push(`- Total runs on delivery: ${runs}`);
  }
  
  lines.push("");
  lines.push("INSTRUCTION: Generate exactly one concise cricket commentary sentence.");
  lines.push("If the data is insufficient, say something like 'A dot ball' or");
  lines.push("'A routine delivery'. Do NOT invent player names, statistics,");
  lines.push("or match events.");
  
  return lines.join("\n");
}

export function generateFallbackCommentary(
  innings: number,
  overNumber: number,
  ballNumber: number,
  runs?: number | null,
  eventType?: string | null
): string {
  const ballsInOver = ballNumber - 1;
  
  if (eventType === "dot") {
    return `Ball ${ballsInOver + 1}: dot ball over ${overNumber}`;
  }
  
  if (eventType === "single") {
    return `Ball ${ballsInOver + 1}: single taken over ${overNumber}`;
  }
  
  if (eventType === "four") {
    return `Ball ${ballsInOver + 1}: four to the boundary over ${overNumber}`;
  }
  
  if (eventType === "six") {
    return `Ball ${ballsInOver + 1}: six over ${overNumber}`;
  }
  
  if (eventType === "wicket" || eventType === "bowled" || eventType === "caught") {
    return `Ball ${ballsInOver + 1}: wicket falls over ${overNumber}`;
  }
  
  if (eventType === "wide") {
    return `Ball ${ballsInOver + 1}: wide, 1 extra run over ${overNumber}`;
  }

  if (eventType === "no-ball") {
    return `Ball ${ballsInOver + 1}: no-ball, 1 extra run over ${overNumber}`;
  }
  
  if (eventType === "bye") {
    return `Ball ${ballsInOver + 1}: bye over ${overNumber}`;
  }
  
  if (eventType === "leg-bye") {
    return `Ball ${ballsInOver + 1}: leg-bye over ${overNumber}`;
  }
  
  if (runs !== undefined && runs !== null && runs > 0) {
    return `Ball ${ballsInOver + 1}: ${runs} run${runs > 1 ? "s" : ""} over ${overNumber}`;
  }
  
  return `Ball ${ballsInOver + 1}: over ${overNumber}`;
}

export default {
  callGemini,
  buildCommentaryPrompt,
  generateFallbackCommentary,
};