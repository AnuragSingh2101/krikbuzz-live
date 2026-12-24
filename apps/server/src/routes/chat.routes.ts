import { type Request, type Response, Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { rateLimit } from "../middleware/rate-limit.middleware.js";
import { ModerationUnavailableError, moderateMessage } from "../utils/moderation.js";
import { broadcastChatMessage } from "../ws.js";

const router = Router();

const sendChatSchema = z.object({
  text: z.string().trim().min(1, "Message cannot be empty").max(500, "Message is too long"),
});

const historyQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().datetime().optional(),
});

/**
 * POST /api/matches/:id/chat
 * Requires authentication, enforces 5 messages / 10s per user,
 * moderates via Gemini AI (fails closed with 503 if unavailable),
 * persists approved messages, and broadcasts via WebSocket.
 */
router.post(
  "/:id/chat",
  authenticate,
  rateLimit({ max: 5, windowMs: 10_000 }),
  async (req: Request, res: Response) => {
    const matchId = req.params.id;
    const userId = req.user?.id;
    if (!matchId || !userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const parsed = sendChatSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Invalid message text",
        details: parsed.error.format(),
      });
    }

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { id: true },
    });

    if (!match) {
      return res.status(404).json({ error: "Match not found" });
    }

    const { text } = parsed.data;

    let moderationResult;
    try {
      moderationResult = await moderateMessage(text);
    } catch (error) {
      const reason =
        error instanceof ModerationUnavailableError
          ? error.message
          : "AI moderation provider is temporarily unavailable";
      return res.status(503).json({
        error: "Moderation service unavailable",
        reason,
      });
    }

    if (!moderationResult.allowed) {
      return res.status(422).json({
        error: "Message rejected by moderation",
        category: moderationResult.category,
        reason: moderationResult.reason,
      });
    }

    try {
      const created = await prisma.chatMessage.create({
        data: {
          text,
          userId,
          matchId,
          moderationStatus: "approved",
        },
        select: {
          id: true,
          userId: true,
          text: true,
          createdAt: true,
          user: {
            select: { name: true },
          },
        },
      });

      const payload = {
        id: created.id,
        userId: created.userId,
        name: created.user.name || "Fan",
        text: created.text,
        createdAt: created.createdAt.toISOString(),
      };

      broadcastChatMessage(matchId, payload);

      return res.status(201).json({ message: payload });
    } catch (error) {
      console.error("Error persisting chat message:", error);
      return res.status(500).json({ error: "Failed to persist chat message" });
    }
  }
);

/**
 * GET /api/matches/:id/chat?limit=50&cursor=
 * Returns persisted approved messages in chronological order.
 * Never exposes email or passwordHash.
 */
router.get("/:id/chat", async (req: Request, res: Response) => {
  const matchId = req.params.id;
  if (!matchId) {
    return res.status(400).json({ error: "Missing match id" });
  }

  const parsed = historyQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Invalid pagination parameters",
      details: parsed.error.format(),
    });
  }

  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true },
  });

  if (!match) {
    return res.status(404).json({ error: "Match not found" });
  }

  const { limit, cursor } = parsed.data;

  const where = {
    matchId,
    moderationStatus: "approved",
    ...(cursor ? { createdAt: { lt: new Date(cursor) } } : {}),
  };

  const rows = await prisma.chatMessage.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: limit + 1,
    select: {
      id: true,
      userId: true,
      text: true,
      createdAt: true,
      user: {
        select: { name: true },
      },
    },
  });

  let nextCursor: string | null = null;
  if (rows.length > limit) {
    const oldest = rows.pop();
    nextCursor = oldest ? oldest.createdAt.toISOString() : null;
  }

  // Return in chronological display order (oldest -> newest).
  const messages = rows.reverse().map((msg) => ({
    id: msg.id,
    userId: msg.userId,
    name: msg.user.name || "Fan",
    text: msg.text,
    createdAt: msg.createdAt.toISOString(),
  }));

  return res.json({ messages, nextCursor });
});

export default router;
