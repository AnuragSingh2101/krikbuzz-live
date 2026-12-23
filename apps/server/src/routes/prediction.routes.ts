import { type Request, type Response, Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { authenticate } from "../middleware/auth.middleware.js";

const router = Router();

const predictionBodySchema = z.object({
  innings: z.coerce.number().int().min(1),
  over: z.coerce.number().int().min(1),
  bucket: z.enum(["0-5", "6-10", "11+"]),
});

const leaderboardQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

/**
 * POST /api/matches/:id/predictions
 * Requires authentication.
 * Uses a match row lock inside a transaction so predictions cannot race the first ball of an over.
 */
router.post("/:id/predictions", authenticate, async (req: Request, res: Response) => {
  const result = predictionBodySchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({
      error: "Invalid prediction data",
      details: result.error.format(),
    });
  }

  const matchId = req.params.id;
  const userId = req.user?.id;
  if (!matchId || !userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const { innings, over, bucket } = result.data;

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      // Acquire row-level lock on the Match to serialize against first-ball inserts.
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM "Match" WHERE id = ${matchId} FOR UPDATE
      `;

      if (locked.length === 0) {
        return { kind: "NOT_FOUND" as const };
      }

      const firstBall = await tx.ball.findFirst({
        where: { matchId, innings, overNumber: over },
        select: { id: true },
      });

      if (firstBall) {
        return { kind: "OVER_STARTED" as const };
      }

      const existing = await tx.prediction.findUnique({
        where: {
          userId_matchId_innings_overNumber: {
            userId,
            matchId,
            innings,
            overNumber: over,
          },
        },
        select: { id: true },
      });

      if (existing) {
        return { kind: "DUPLICATE" as const };
      }

      const created = await tx.prediction.create({
        data: {
          userId,
          matchId,
          innings,
          overNumber: over,
          bucket,
          points: 0,
        },
      });

      return { kind: "CREATED" as const, prediction: created };
    });

    if (outcome.kind === "NOT_FOUND") {
      return res.status(404).json({ error: "Match not found" });
    }
    if (outcome.kind === "OVER_STARTED") {
      return res.status(409).json({
        error: "Over has already started; predictions are locked",
        code: "OVER_STARTED",
      });
    }
    if (outcome.kind === "DUPLICATE") {
      return res.status(409).json({
        error: "You already have a prediction for this over",
        code: "DUPLICATE",
      });
    }

    const p = outcome.prediction;
    return res.status(201).json({
      prediction: {
        id: p.id,
        innings: p.innings,
        over: p.overNumber,
        bucket: p.bucket,
        actualRuns: p.actualRuns,
        actualBucket: p.actualBucket,
        points: p.points,
        scored: p.scoredAt !== null,
        scoredAt: p.scoredAt,
        createdAt: p.createdAt,
      },
    });
  } catch (error) {
    console.error("Error submitting prediction:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * GET /api/matches/:id/predictions/me
 * Requires authentication. Returns only the logged-in user's predictions.
 */
router.get("/:id/predictions/me", authenticate, async (req: Request, res: Response) => {
  const matchId = req.params.id;
  const userId = req.user?.id;
  if (!matchId || !userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const rows = await prisma.prediction.findMany({
    where: { matchId, userId },
    orderBy: [{ innings: "asc" }, { overNumber: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      innings: true,
      overNumber: true,
      bucket: true,
      actualRuns: true,
      actualBucket: true,
      points: true,
      scoredAt: true,
      createdAt: true,
    },
  });

  const predictions = rows.map((p) => ({
    id: p.id,
    innings: p.innings,
    over: p.overNumber,
    bucket: p.bucket,
    actualRuns: p.actualRuns,
    actualBucket: p.actualBucket,
    points: p.points,
    scored: p.scoredAt !== null,
    scoredAt: p.scoredAt,
    createdAt: p.createdAt,
  }));

  return res.json({ predictions });
});

/**
 * GET /api/matches/:id/leaderboard
 * Public paginated leaderboard with deterministic tie-breaking.
 * Never exposes email addresses or password hashes.
 */
router.get("/:id/leaderboard", async (req: Request, res: Response) => {
  const matchId = req.params.id;
  if (!matchId) {
    return res.status(400).json({ error: "Missing match id" });
  }

  const parsed = leaderboardQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Invalid pagination parameters",
      details: parsed.error.format(),
    });
  }

  const { page, limit } = parsed.data;

  const rows = await prisma.prediction.findMany({
    where: { matchId },
    select: {
      userId: true,
      points: true,
      scoredAt: true,
      user: {
        select: {
          name: true,
        },
      },
    },
  });

  const statsMap = new Map<
    string,
    { name: string; points: number; predictions: number; correctPredictions: number }
  >();

  for (const row of rows) {
    const existing = statsMap.get(row.userId) ?? {
      name: row.user.name || "Fan",
      points: 0,
      predictions: 0,
      correctPredictions: 0,
    };
    existing.predictions += 1;
    existing.points += row.points;
    if (row.scoredAt !== null && row.points === 10) {
      existing.correctPredictions += 1;
    }
    statsMap.set(row.userId, existing);
  }

  const sorted = Array.from(statsMap.entries())
    .map(([userId, stats]) => ({ userId, ...stats }))
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.correctPredictions !== a.correctPredictions) {
        return b.correctPredictions - a.correctPredictions;
      }
      return a.userId.localeCompare(b.userId);
    });

  const total = sorted.length;
  const start = (page - 1) * limit;
  const leaderboard = sorted.slice(start, start + limit).map((entry, idx) => ({
    rank: start + idx + 1,
    userId: entry.userId,
    name: entry.name,
    points: entry.points,
    predictions: entry.predictions,
    correctPredictions: entry.correctPredictions,
  }));

  return res.json({ leaderboard, page, limit, total });
});

export default router;
