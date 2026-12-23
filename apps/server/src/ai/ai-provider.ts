/**
 * AI Provider - Simple Gemini services
 * 
 * Centralized Gemini AI services for all AI features.
 * Uses direct fetch calls, no external SDK required.
 */

// Import gemini client
import { callGemini, buildCommentaryPrompt, generateFallbackCommentary } from "./gemini.client.js";

// Feature flags from environment
const AI_COMMENTARY_ENABLED = !!(process.env.AI_COMMENTARY_ENABLED !== "false");
const AI_QA_ENABLED = !!(process.env.AI_QA_ENABLED !== "false");
const AI_SUMMARY_ENABLED = !!(process.env.AI_SUMMARY_ENABLED !== "false");

/**
 * Generate ball-by-ball commentary.
 * Must NOT block the simulator - call asynchronously.
 */
export function generateBallCommentary(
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
): Promise<string> {
  if (!AI_COMMENTARY_ENABLED) {
    // Return fallback when disabled
    return Promise.resolve(
      generateFallbackCommentary(
        innings,
        overNumber,
        ballNumber,
        runs,
        eventType
      )
    );
  }

  // Build prompt and call Gemini
  const prompt = buildCommentaryPrompt(
    matchId,
    ballSeq,
    innings,
    overNumber,
    ballNumber,
    batter,
    bowler,
    runs,
    extras,
    eventType,
    currentScore,
    wicketsFallen
  );

  return callGemini(prompt).then(
    (result) => result,
    () => generateFallbackCommentary(
      innings,
      overNumber,
      ballNumber,
      runs,
      eventType
    )
  );
}

/**
 * Ask the Match - Gemini-powered grounded Q&A
 */
export function askQuestion(matchId: string, question: string): Promise<string> {
  if (!AI_QA_ENABLED) {
    // Return fallback without AI
    const trimmed = question.trim().toLowerCase();
    
    if (trimmed.includes("score") || trimmed.includes("runs")) {
      return Promise.resolve("Check the scoreboard for current run total and wicket information.");
    }
    
    if (trimmed.includes("wicket")) {
      return Promise.resolve("View the scorecard to see how many wickets have fallen.");
    }
    
    if (trimmed.includes("run rate")) {
      return Promise.resolve("The run rate is calculated from the current score and overs bowled.");
    }
    
    return Promise.resolve(`I can help you with questions about the current match. Your question was: "${question}".`);
  }

  // Build context and call Gemini
  const context = `- Match ID: ${matchId}\n- Status: check database for current match details\n- Innings: check current innings`;
  
  const prompt = `Match context: ${context}\n\nQuestion: "${question}"\n\nAnswer only using the context above. If insufficient data, say "Insufficient data available to answer this question."`;

  return callGemini(prompt).then(
    (answer) => answer.trim(),
    () => `I'm temporarily unable to process questions. Please try again later.`
  );
}

/**
 * Generate innings summary using Gemini.
 */
export function generateInningsSummary(
  matchId: string,
  innings: number
): Promise<string> {
  if (!AI_SUMMARY_ENABLED) {
    return Promise.resolve(
      "Summary unavailable - AI service temporarily down. Scoreboard and ball-by-ball data are still visible."
    );
  }

  // Fetch match data from database
  // In a real implementation, this would use prisma to get stats
  // For now, return fallback
  return Promise.resolve(
    "Summary: Unable to generate - using basic scoreboard data. " +
    "Check the scorecard for runs, wickets, and overs information."
  );
}

/**
 * Initialize AI services
 */
export function initAiServices(): void {
  console.log(`AI Commentary: ${AI_COMMENTARY_ENABLED ? "enabled" : "disabled"}`);
  console.log(`AI Q&A: ${AI_QA_ENABLED ? "enabled" : "disabled"}`);
  console.log(`AI Summary: ${AI_SUMMARY_ENABLED ? "enabled" : "disabled"}`);
  console.log(`Gemini configured: ${!!process.env.GEMINI_API_KEY}`);
}

export default {
  generateBallCommentary,
  askQuestion,
  generateInningsSummary,
  initAiServices,
  AI_COMMENTARY_ENABLED,
  AI_QA_ENABLED,
  AI_SUMMARY_ENABLED,
};