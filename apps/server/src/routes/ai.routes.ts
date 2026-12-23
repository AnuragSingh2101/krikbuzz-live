import { type Request, type Response, Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { askQuestion, generateInningsSummary } from "../ai/index.js";

const router = Router();

const askBodySchema = z.object({
  question: z.string().min(1).max(500),
});

// GET /api/matches/:id/commentary
router.get("/:id/commentary", async (req: Request, res: Response) => {
  const matchId = req.params.id;
  if (!matchId) {
    return res.status(400).json({ error: "Missing match id" });
  }

  const match = await prisma.match.findUnique({ where: { id: matchId } });
  if (!match) {
    return res.status(404).json({ error: "Match not found" });
  }

  const limit = z.coerce.number().int().min(1).max(200).default(50).parse(req.query.limit);

  const commentaries = await prisma.commentary.findMany({
    where: { matchId },
    orderBy: { createdAt: "asc" },
    take: limit,
  });

  return res.json({
    commentaries: commentaries.map((c, idx) => ({
      id: c.id,
      ballSeq: idx + 1,
      text: c.text,
      createdAt: c.createdAt,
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

  const match = await prisma.match.findUnique({ where: { id: matchId } });
  if (!match) {
    return res.status(404).json({ error: "Match not found" });
  }

  const answer = await askQuestion(matchId, parsed.data.question);
  return res.json({ answer });
});

// GET /api/matches/:id/summary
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
    });
  }

  const totalRuns = inningsBalls.reduce((sum, b) => sum + b.runs, 0);
  const totalWickets = inningsBalls.reduce((sum, b) => sum + b.wickets, 0);
  const legalBalls = inningsBalls.filter((b) => b.legalDelivery).length;
  const overs = `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

  let summary: string;
  try {
    const aiSummary = await generateInningsSummary(matchId, innings);
    summary =
      aiSummary && !aiSummary.includes("unavailable")
        ? aiSummary
        : `${match.title} — Innings ${innings}: ${totalRuns}/${totalWickets} after ${overs} overs (${inningsBalls.length} deliveries recorded).`;
  } catch {
    summary = `${match.title} — Innings ${innings}: ${totalRuns}/${totalWickets} after ${overs} overs (${inningsBalls.length} deliveries recorded).`;
  }

  return res.json({
    summary,
    innings,
    status: match.status,
    totalRuns,
    totalWickets,
    overs,
  });
});

export default router;
