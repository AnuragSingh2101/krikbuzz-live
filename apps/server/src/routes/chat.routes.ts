import { type Request, type Response, Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { rateLimit } from "../middleware/rate-limit.middleware.js";
import { moderateMessage } from "../utils/moderation.js";

const router = Router();

const sendChatSchema = z.object({
  text: z.string().trim().min(1).max(500),
});

/**
 * POST /api/matches/:id/chat
 * Send a chat message for a match.
 * Requires authentication.
 * Rate limited to 5 messages per 10 seconds per user.
 * AI moderation enforced. Rejected messages are not persisted.
 */
router.post(
  "/:id/chat",
  authenticate,
  rateLimit(),
  async (req: Request, res: Response) => {
    // Validate match exists
    const matchId = req.params.id;
    if (!matchId) {
      return res.status(400).json({ error: "Missing match id" });
    }

    const match = await prisma.match.findUnique({
      where: { id: matchId },
    });

    if (!match) {
      return res.status(404).json({ error: "Match not found" });
    }

    // Validate request body
    const result = sendChatSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(422).json({
        error: "Invalid message text",
        details: result.error.format(),
      });
    }

    const { text } = result.data;

    // Run AI moderation
    let moderationResult: { allowed: boolean; category: string; reason: string };
    try {
      moderationResult = await moderateMessage(text);
    } catch (error) {
      // AI provider unavailable - fail closed
      return res.status(503).json({
        error: "Moderation service unavailable",
        message: "AI moderation provider is temporarily unavailable. Please try again later.",
      });
    }

    // Reject messages that fail moderation
    if (!moderationResult.allowed) {
      return res.status(422).json({
        error: "Message rejected by moderation",
        category: moderationResult.category,
        reason: moderationResult.reason,
      });
    }

    // Persist the approved message
    try {
      const message = await prisma.chatMessage.create({
        data: {
          text,
          userId: (req as any).user?.id,
          matchId,
          moderationStatus: "approved",
        } as any,
      });

      return res.status(201).json({
        message: {
          id: message.id,
          userId: message.userId,
          name: (req as any).user?.name,
          text: message.text,
          createdAt: message.createdAt.toISOString(),
          moderationStatus: message.moderationStatus,
        },
      });
    } catch (error) {
      console.error("Error persisting chat message:", error);
      return res.status(500).json({
        error: "Failed to send message",
        message: "An error occurred while sending your message. Please try again.",
      });
    }
  }
);

/**
 * GET /api/matches/:id/chat
 * Retrieve chat message history for a match.
 * Supports pagination with limit and cursor.
 */
router.get(
  "/:id/chat",
  async (req: Request, res: Response) => {
    const matchId = req.params.id;

    // Validate match exists
    const match = await prisma.match.findUnique({
      where: { id: matchId },
    });

    if (!match) {
      return res.status(404).json({ error: "Match not found" });
    }

    // Parse and validate pagination parameters
    const limit = z
      .coerce.number()
      .int()
      .min(1)
      .max(100)
      .default(50)
      .parse(req.query.limit);

    const cursor = req.query.cursor ? String(req.query.cursor) : undefined;

    // Build where clause for pagination
    const where = cursor
      ? {
          matchId,
          createdAt: { lt: new Date(cursor) },
        }
      : {};

    const messages = await prisma.chatMessage.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit + 1, // Get one extra to determine if there's a next page
      include: { user: true },
    });

    let nextCursor: string | null = null;
    if (messages.length > limit) {
      const nextMessage = messages.pop();
      nextCursor = nextMessage ? nextMessage.createdAt.toISOString() : null;
    }

    return res.json({
      messages: messages.map((msg) => ({
        id: msg.id,
        senderName: msg.user?.name || "Unknown",
        text: msg.text,
        createdAt: msg.createdAt,
        moderationStatus: msg.moderationStatus,
      })),
      nextCursor,
    });
  }
);

export default router;
