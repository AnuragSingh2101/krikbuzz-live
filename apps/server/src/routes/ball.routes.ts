import { type Request, type Response, Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";

const router = Router();

const ballQuerySchema = z.object({
  since: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});

// GET /api/matches/:matchId/balls
router.get("/:matchId/balls", async (req: Request, res: Response) => {
  const matchId = req.params.matchId;
  if (!matchId) {
    return res.status(400).json({ error: "Missing matchId" });
  }

  const result = ballQuerySchema.safeParse({
    since: req.query.since,
    limit: req.query.limit,
  });

  if (!result.success) {
    return res.status(400).json({
      error: "Invalid query parameters",
      details: result.error.format(),
    });
  }

  const { since, limit } = result.data;

  const where = since > 0 ? { matchId, seq: { gt: since } } : { matchId };

  const balls = await prisma.ball.findMany({
    where,
    orderBy: { seq: "asc" },
    take: limit,
  });

  let nextCursor: number | null = null;
  if (balls.length === limit) {
    const lastBall = balls[balls.length - 1];
    nextCursor = lastBall ? lastBall.seq : null;
  }

  return res.json({
    balls,
    nextCursor,
  });
});

// GET /api/matches/:matchId/balls/count
router.get("/:matchId/balls/count", async (req: Request, res: Response) => {
  const matchId = req.params.matchId;
  if (!matchId) {
    return res.status(400).json({ error: "Missing matchId" });
  }

  const count = await prisma.ball.count({
    where: { matchId },
  });

  return res.json({
    totalBalls: count,
  });
});

export default router;
