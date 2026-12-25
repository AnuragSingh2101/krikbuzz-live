import { type Request, type Response, Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { authenticate, requireRole } from "../middleware/auth.middleware.js";
import { getSimulatorStatus, shutdownSimulator, startSimulator } from "../simulator.js";
import { getConnectedClientCount } from "../ws.js";

const router = Router();

// All admin routes require an authenticated ADMIN user.
router.use(authenticate, requireRole("ADMIN"));

const startSimulatorSchema = z.object({
  matchId: z.string().min(1),
  intervalMs: z.coerce.number().int().min(500).max(30_000).optional(),
});

const createMatchSchema = z.object({
  title: z.string().trim().min(3).max(120),
  teamA: z.string().trim().min(2).max(60),
  teamB: z.string().trim().min(2).max(60),
  venue: z.string().trim().max(120).optional(),
  status: z.enum(["scheduled", "live", "completed"]).default("scheduled"),
});

// POST /api/admin/matches
router.post("/matches", async (req: Request, res: Response) => {
  const parsed = createMatchSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Invalid match details",
      details: parsed.error.format(),
    });
  }

  const created = await prisma.match.create({
    data: {
      title: parsed.data.title,
      teamA: parsed.data.teamA,
      teamB: parsed.data.teamB,
      venue: parsed.data.venue || null,
      status: parsed.data.status,
      currentInnings: "1",
    },
  });

  return res.status(201).json({ match: created });
});

// GET /api/admin/overview
router.get("/overview", async (_req: Request, res: Response) => {
  const [users, matches, balls, predictions, chatMessages] = await Promise.all([
    prisma.user.count(),
    prisma.match.count(),
    prisma.ball.count(),
    prisma.prediction.count(),
    prisma.chatMessage.count(),
  ]);

  return res.json({
    counts: { users, matches, balls, predictions, chatMessages },
    simulator: getSimulatorStatus(),
    wsClients: getConnectedClientCount(),
    uptimeSeconds: Math.floor(process.uptime()),
  });
});

// GET /api/admin/users
router.get("/users", async (_req: Request, res: Response) => {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
    },
  });
  return res.json({ users });
});

// GET /api/admin/moderation
router.get("/moderation", async (_req: Request, res: Response) => {
  const messages = await prisma.chatMessage.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      matchId: true,
      text: true,
      moderationStatus: true,
      createdAt: true,
      user: { select: { name: true } },
    },
  });

  return res.json({
    messages: messages.map((m) => ({
      id: m.id,
      matchId: m.matchId,
      userName: m.user.name || "Fan",
      text: m.text,
      moderationStatus: m.moderationStatus,
      createdAt: m.createdAt.toISOString(),
    })),
  });
});

// POST /api/admin/simulator/start
router.post("/simulator/start", async (req: Request, res: Response) => {
  const parsed = startSimulatorSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Invalid simulator parameters",
      details: parsed.error.format(),
    });
  }

  try {
    const status = await startSimulator(prisma, parsed.data.matchId, parsed.data.intervalMs);
    return res.json({ simulator: status });
  } catch (err) {
    return res.status(404).json({ error: (err as Error).message });
  }
});

// POST /api/admin/simulator/stop
router.post("/simulator/stop", (_req: Request, res: Response) => {
  shutdownSimulator();
  return res.json({ simulator: getSimulatorStatus() });
});

export default router;
