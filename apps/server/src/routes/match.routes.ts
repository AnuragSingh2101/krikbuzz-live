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

  let firstInningsRuns: number | null = null;

  const inningsSummaries = inningsNumbers.map((innings) => {
    const inningsBalls = balls.filter((b) => b.innings === innings);
    const summary = calculateInningsSummary(inningsBalls);

    if (innings === 1) {
      firstInningsRuns = summary.totalRuns;
    }

    const batterMap = new Map<
      string,
      { name: string; runs: number; balls: number; fours: number; sixes: number }
    >();
    const bowlerMap = new Map<
      string,
      { name: string; balls: number; runs: number; wickets: number }
    >();

    for (const ball of inningsBalls) {
      if (ball.batter) {
        const entry = batterMap.get(ball.batter) ?? {
          name: ball.batter,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
        };
        if (ball.legalDelivery) {
          entry.balls += 1;
          const batRuns = Math.max(0, ball.runs - ball.extras);
          entry.runs += batRuns;
          if (ball.eventType === "four") entry.fours += 1;
          if (ball.eventType === "six") entry.sixes += 1;
        }
        batterMap.set(ball.batter, entry);
      }

      if (ball.bowler) {
        const entry = bowlerMap.get(ball.bowler) ?? {
          name: ball.bowler,
          balls: 0,
          runs: 0,
          wickets: 0,
        };
        entry.runs += ball.runs;
        if (ball.legalDelivery) {
          entry.balls += 1;
        }
        entry.wickets += ball.wickets;
        bowlerMap.set(ball.bowler, entry);
      }
    }

    const batters = Array.from(batterMap.values())
      .map((b) => ({
        ...b,
        strikeRate: b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.runs - a.runs);

    const bowlers = Array.from(bowlerMap.values())
      .map((b) => ({
        ...b,
        overs: `${Math.floor(b.balls / 6)}.${b.balls % 6}`,
        economy: b.balls > 0 ? Number(((b.runs / b.balls) * 6).toFixed(2)) : 0,
      }))
      .sort((a, b) => b.wickets - a.wickets || a.economy - b.economy);

    let requiredRate: number | null = null;
    if (innings >= 2 && firstInningsRuns !== null) {
      const target = firstInningsRuns + 1;
      const runsNeeded = Math.max(0, target - summary.totalRuns);
      const ballsRemaining = Math.max(0, 120 - summary.legalBalls);
      requiredRate =
        ballsRemaining > 0 ? Number(((runsNeeded / ballsRemaining) * 6).toFixed(2)) : null;
    }

    return {
      innings: summary.innings,
      totalRuns: summary.totalRuns,
      totalWickets: summary.totalWickets,
      legalOvers: summary.legalOvers,
      legalBalls: summary.legalBalls,
      runRate: summary.runRate,
      requiredRate,
      latestSeq: summary.latestSeq,
      batters,
      bowlers,
    };
  });

  return res.json({
    matchId: id,
    matchTitle: (await prisma.match.findUnique({ where: { id } }))?.title || "",
    innings: inningsSummaries,
  });
});

export default router;
