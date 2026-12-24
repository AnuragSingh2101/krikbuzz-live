import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  askQuestion,
  generateBallCommentary,
  generateInningsSummary,
} from "../ai/ai-provider.js";
import { buildCommentaryPrompt, generateFallbackCommentary } from "../ai/gemini.client.js";

describe("AI commentary, Ask the Match, and innings summary", () => {
  it("generates fallback commentary for dots, boundaries, wickets, and extras", () => {
    assert.match(generateFallbackCommentary(1, 1, 1, 0, "dot"), /dot ball/i);
    assert.match(generateFallbackCommentary(1, 1, 2, 4, "four"), /four/i);
    assert.match(generateFallbackCommentary(1, 1, 3, 6, "six"), /six/i);
    assert.match(generateFallbackCommentary(1, 1, 4, 0, "wicket"), /wicket/i);
    assert.match(generateFallbackCommentary(1, 1, 5, 1, "wide"), /wide/i);
    assert.match(generateFallbackCommentary(1, 1, 6, 1, "no-ball"), /no-ball/i);
  });

  it("includes anti-hallucination constraints in commentary prompt", () => {
    const prompt = buildCommentaryPrompt("demo", 1, 1, 1, 2, "R. Sharma", "M. Starc", 4, 0, "four");
    assert.match(prompt, /never invent/i);
    assert.match(prompt, /R\. Sharma/);
    assert.match(prompt, /M\. Starc/);
  });

  it("falls back safely when GEMINI_API_KEY is not configured", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const commentary = await generateBallCommentary("demo", 1, 1, 1, 2, "R. Sharma", "M. Starc", 4, 0, "four");
      assert.match(commentary, /four/i);

      const answer = await askQuestion("demo", "What is the score?", "Score: 12/0 in 1.0 overs");
      assert.match(answer, /12\/0/);
    } finally {
      if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    }
  });

  it("distinguishes in-progress and completed innings summaries using real stats", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const liveSummary = await generateInningsSummary({
        matchTitle: "IND vs AUS",
        teamA: "India",
        teamB: "Australia",
        innings: 1,
        status: "live",
        totalRuns: 12,
        totalWickets: 0,
        overs: "1.0",
        runRate: "12.00",
        fours: 1,
        sixes: 1,
        topScorer: "V. Kohli (7 runs)",
        inProgress: true,
      });
      assert.match(liveSummary, /In-progress summary/i);
      assert.match(liveSummary, /12\/0/);
      assert.match(liveSummary, /V\. Kohli \(7 runs\)/);

      const completedSummary = await generateInningsSummary({
        matchTitle: "IND vs AUS",
        teamA: "India",
        teamB: "Australia",
        innings: 1,
        status: "completed",
        totalRuns: 184,
        totalWickets: 6,
        overs: "20.0",
        runRate: "9.20",
        fours: 15,
        sixes: 8,
        inProgress: false,
      });
      assert.match(completedSummary, /Completed innings summary/i);
      assert.match(completedSummary, /184\/6/);
    } finally {
      if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    }
  });
});
