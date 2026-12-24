import { type Request, type Response, Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { askQuestion, generateInningsSummary, type InningsStatsContext } from "../ai/index.js";

const router = Router();

const askBodySchema = z.object({
  question: z.string().trim().min(1, "Question cannot be empty").max(500, "Question is too long"),
});

function computeInningsStats(
  match: { title: string; teamA: string; teamB: string; status: string },
  innings: number,
  balls: Array<{
    innings: number;
    runs: number;
    extras: number;
    wickets: number;
    eventType: string | null;
    legalDelivery: boolean;
    batter: string | null;
  }>
): InningsStatsContext {
  const inningsBalls = balls.filter((b) => b.innings === innings);
  const totalRuns = inningsBalls.reduce((sum, b) => sum + b.runs, 0);
  const totalWickets = inningsBalls.reduce((sum, b) => sum + b.wickets, 0);
  const legalBalls = inningsBalls.filter((b) => b.legalDelivery).length;
  const overs = `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
  const runRate = legalBalls > 0 ? ((totalRuns / legalBalls) * 6).toFixed(2) : "0.00";
  const fours = inningsBalls.filter((b) => b.eventType === "four").length;
  const sixes = inningsBalls.filter((b) => b.eventType === "six").length;

  const batterRuns = new Map<string, number>();
  for (const b of inningsBalls) {
    if (b.batter && b.legalDelivery) {
      const batRuns = Math.max(0, b.runs - b.extras);
      batterRuns.set(b.batter, (batterRuns.get(b.batter) ?? 0) + batRuns);
    }
  }
  let topScorer: string | undefined;
  let topRuns = -1;
  for (const [name, r] of batterRuns.entries()) {
    if (r > topRuns) {
      topRuns = r;
      topScorer = `${name} (${r} runs)`;
    }
  }

  const inProgress = match.status.toLowerCase() !== "completed";

  return {
    matchTitle: match.title,
    teamA: match.teamA,
    teamB: match.teamB,
    innings,
    status: match.status,
    totalRuns,
    totalWickets,
    overs,
    runRate,
    fours,
    sixes,
    topScorer,
    inProgress,
  };
}

// GET /api/matches/:id/commentary?limit=50
router.get("/:id/commentary", async (req: Request, res: Response) => {
  const matchId = req.params.id;
  if (!matchId) {
    return res.status(400).json({ error: "Missing match id" });
  }

  const match = await prisma.match.findUnique({ where: { id: matchId }, select: { id: true } });
  if (!match) {
    return res.status(404).json({ error: "Match not found" });
  }

  const limit = z.coerce.number().int().min(1).max(200).default(50).parse(req.query.limit);

  const commentaries = await prisma.commentary.findMany({
    where: { matchId },
    orderBy: { createdAt: "asc" },
    take: limit,
    select: {
      id: true,
      text: true,
      createdAt: true,
      ball: {
        select: {
          seq: true,
          overNumber: true,
          ballNumber: true,
          runs: true,
          eventType: true,
        },
      },
    },
  });

  return res.json({
    commentaries: commentaries.map((c, idx) => ({
      id: c.id,
      ballSeq: c.ball?.seq ?? idx + 1,
      overNumber: c.ball?.overNumber ?? null,
      ballNumber: c.ball?.ballNumber ?? null,
      runs: c.ball?.runs ?? null,
      eventType: c.ball?.eventType ?? null,
      text: c.text,
      createdAt: c.createdAt.toISOString(),
    })),
  });
});

// POST /api/matches/:id/ask
router.post("/:id/ask", authenticate, async (req: Request, res: Response) => {
  const matchId = req.params.id;
  if (!matchId) {
    return res.status(400).json({ error: "Missing match id" });
  }

  const parsed = askBodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Invalid question",
      details: parsed.error.format(),
    });
  }

  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: { balls: { orderBy: { seq: "asc" } } },
  });
  if (!match) {
    return res.status(404).json({ error: "Match not found" });
  }

  const innings = Number(match.currentInnings ?? 1) || 1;
  const stats = computeInningsStats(match, innings, match.balls);
  const lastBall = match.balls[match.balls.length - 1];

  const contextLines = [
    `Match: ${stats.matchTitle} (${stats.teamA} vs ${stats.teamB})`,
    `Status: ${stats.status}`,
    `Current Innings: ${stats.innings}`,
    `Score: ${stats.totalRuns}/${stats.totalWickets} in ${stats.overs} overs (Run Rate: ${stats.runRate})`,
    `Boundaries: ${stats.fours} fours, ${stats.sixes} sixes`,
    `Deliveries recorded: ${match.balls.length}`,
    stats.topScorer ? `Top scorer: ${stats.topScorer}` : "Top scorer: Not available",
    lastBall
      ? `Last delivery: Over ${lastBall.overNumber}.${lastBall.ballNumber}, ${lastBall.runs} run(s), event=${lastBall.eventType ?? "unknown"}`
      : "Last delivery: None yet",
  ];

  const answer = await askQuestion(matchId, parsed.data.question, contextLines.join("\n"));
  return res.json({ answer });
});

// GET /api/matches/:id/summary?innings=1
router.get("/:id/summary", async (req: Request, res: Response) => {
  const matchId = req.params.id;
  if (!matchId) {
    return res.status(400).json({ error: "Missing match id" });
  }

  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: { balls: { orderBy: { seq: "asc" } } },
  });

  if (!match) {
    return res.status(404).json({ error: "Match not found" });
  }

  const innings = Number(req.query.innings ?? 1) || 1;
  const inningsBalls = match.balls.filter((b) => b.innings === innings);

  if (inningsBalls.length === 0) {
    return res.json({
      summary: `Innings ${innings}: No balls recorded yet for ${match.title}.`,
      innings,
      status: match.status,
      inProgress: match.status.toLowerCase() !== "completed",
    });
  }

  const stats = computeInningsStats(match, innings, match.balls);
  const summary = await generateInningsSummary(stats);

  return res.json({
    summary,
    innings,
    status: match.status,
    inProgress: stats.inProgress,
    totalRuns: stats.totalRuns,
    totalWickets: stats.totalWickets,
    overs: stats.overs,
    runRate: stats.runRate,
    fours: stats.fours,
    sixes: stats.sixes,
    topScorer: stats.topScorer ?? null,
  });
});

export default router;
