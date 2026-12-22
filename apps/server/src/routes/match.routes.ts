import { type Request, type Response, Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { calculateInningsSummary } from "../utils/scorecalc.js";

const router = Router();

const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
  cursor: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
});

// GET /api/matches
router.get("/", async (req: Request, res: Response) => {
  const result = paginationSchema.safeParse(req.query);

  if (!result.success) {
    return res.status(400).json({
      error: "Invalid pagination parameters",
      details: result.error.format(),
    });
  }

  const { limit, cursor } = result.data;

  const where = cursor ? { id: { lt: cursor } } : {};

  const matches = await prisma.match.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: limit + 1,
  });

  let nextCursor: string | null = null;
  if (matches.length > limit) {
    const nextMatch = matches.pop();
    nextCursor = nextMatch ? nextMatch.id : null;
  }

  return res.json({
    matches,
    nextCursor,
  });
});

// GET /api/matches/:id
router.get("/:id", async (req: Request, res: Response) => {
  const id = req.params.id;
  if (!id) {
    return res.status(400).json({ error: "Missing match id" });
  }

  const match = await prisma.match.findUnique({
    where: { id },
    include: {
      balls: {
        orderBy: { seq: "asc" },
        take: 10,
      },
    },
  });

  if (!match) {
    return res.status(404).json({
      error: "Match not found",
    });
  }

  return res.json({
    id: match.id,
    title: match.title,
    teamA: match.teamA,
    teamB: match.teamB,
    status: match.status,
    venue: match.venue,
    currentInnings: match.currentInnings,
    createdAt: match.createdAt,
    updatedAt: match.updatedAt,
    ballCount: match.balls.length,
  });
});

// GET /api/matches/:id/scorecard
router.get("/:id/scorecard", async (req: Request, res: Response) => {
  const id = req.params.id;
  if (!id) {
    return res.status(400).json({ error: "Missing match id" });
  }

  const balls = await prisma.ball.findMany({
    where: { matchId: id },
    orderBy: { seq: "asc" },
  });

  if (balls.length === 0) {
    return res.status(404).json({
      error: "No ball data found for this match",
    });
  }

  const inningsNumbers = [...new Set(balls.map((b) => b.innings))];

  const inningsSummaries = inningsNumbers.map((innings) => {
    const inningsBalls = balls.filter((b) => b.innings === innings);
    const summary = calculateInningsSummary(inningsBalls);
    return {
      innings: summary.innings,
      totalRuns: summary.totalRuns,
      totalWickets: summary.totalWickets,
      legalOvers: summary.legalOvers,
      legalBalls: summary.legalBalls,
      runRate: summary.runRate,
      latestSeq: summary.latestSeq,
    };
  });

  return res.json({
    matchId: id,
    matchTitle: (await prisma.match.findUnique({ where: { id } }))?.title || "",
    innings: inningsSummaries,
  });
});

export default router;
