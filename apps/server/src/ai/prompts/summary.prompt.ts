/**
 * Innings Summary Prompt Template
 * 
 * Prompt for Gemini-powered innings summary generation.
 * Ensures grounded responses using database statistics.
 */

/** Prompt for innings summary generation */
export const INNINGS_SUMMARY_PROMPT = `
CRICKET INNINGS SUMMARY - DO NOT INVENT DATA:

${``}

INSTRUCTION:
Generate a natural-language innings summary in ONE paragraph.
Include: total runs, wickets, overs, run rate, key events.
If certain statistics are not available, say so clearly.
Distinguish between in-progress and completed innings.
Do NOT invent player names, scores, or match events not in the context above.

RESPONSE FORMAT:
One paragraph summary.
`;
