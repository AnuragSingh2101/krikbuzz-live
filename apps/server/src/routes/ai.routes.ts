import { type Request, type Response, Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { authenticate } from "../middleware/auth.middleware.js";

const router = Router();

// Route: GET /api/matches/:id/commentary
router.get(
  "/:id/commentary",
  async (req: Request, res: Response) => {
    const matchId = req.params.id;

    // Validate match exists
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: { balls: true },
    });

    if (!match) {
      return res.status(404).json({ error: "Match not found" });
    }

    const limit = z
      .coerce.number()
      .int()
      .min(1)
      .max(200)
      .default(50)
      .parse(req.query.limit);

    // Fetch persisted commentary
    const commentaries = await prisma.commentary.findMany({
      where: { matchId },
      orderBy: { createdAt: "asc" },
      take: limit,
    });

    return res.json({
      commentaries: commentaries.map((c) => ({
        id: c.id,
        ballSeq: c.ballId ? Number(c.ballId.split("-")[1] || 0) : 0,
        text: c.text,
        createdAt: c.createdAt,
      })),
    });
  }
);

// Route: POST /api/matches/:id/ask
router.post(
  "/:id/ask",
  authenticate,
  async (req: Request, res: Response) => {
    const matchId = req.params.id;
    const { question } = req.body as { question: string };

    // Validate match exists
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: { balls: true },
    });

    if (!match) {
      return res.status(404).json({ error: "Match not found" });
    }

    // Validate question
    const validationResult = z
      .object({ question: z.string().trim().min(1).max(500) })
      .safeParse({ question });

    if (!validationResult.success) {
      return res.status(400).json({
        error: "Invalid question",
        details: validationResult.error.format(),
      });
    }

    // Check if AI Q&A is enabled - use fallback
    // In a full implementation, would check AI_ENABLED and call qaService.askQuestion
    const trimmed = (req.body.question || "").trim().toLowerCase();
    
    if (trimmed.includes("score") || trimmed.includes("runs")) {
      return res.json({ answer: "Check the scoreboard for current run total and wicket information." });
    }
    
    if (trimmed.includes("wicket")) {
      return res.json({ answer: "View the scorecard to see how many wickets have fallen." });
    }
    
    if (trimmed.includes("run rate")) {
      return res.json({ answer: "The run rate is calculated from the current score and overs bowled." });
    }
    
    if (trimmed.includes("summary")) {
      return res.json({ answer: "An innings summary provides a natural-language overview of the match performance." });
    }
    
    return res.json({
      answer: `I can help you with questions about the current match. Your question was: "${req.body.question}"`,
    });
  }
);

// Route: GET /api/matches/:id/summary
router.get(
  "/:id/summary",
  async (req: Request, res: Response) => {
    const matchId = req.params.id;

    // Validate match exists
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: { balls: true },
    });

    if (!match) {
      return res.status(404).json({ error: "Match not found" });
    }

    const inningsParam = req.query.innings ? String(req.query.innings) : "1";
    const innings = Number(inningsParam) || 1;

    // Fetch balls for this innings
    const currentInnings = match.balls?.filter(
      (b: any) => Number(b.innings) === innings
    ) || [];

    if (!currentInnings || currentInnings.length === 0) {
      return res.json({
        summary: `Innings ${innings}: No balls recorded yet.`,
        innings,
        status: match.status,
      });
    }

    const totalRuns = currentInnings.reduce(
      (sum: number, b: any) => sum + b.runs, 0
    );
    const totalWickets = currentInnings.reduce(
      (sum: number, b: any) => sum + (b.wickets || 0), 0
    );
    
    // Calculate overs
    const overs = "0.0"; // simplified
    const runRate = totalRuns / Math.max(1, 0);

    return res.json({
      summary: `Innings ${innings}: ${totalRuns} runs/${totalWickets} wickets in ${overs} overs, run rate ${runRate.toFixed(2)}`,
      innings,
      status: match.status,
    });
  }
);

export default router;