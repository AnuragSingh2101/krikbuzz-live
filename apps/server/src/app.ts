import express, { type Express, type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import type { HealthResponse } from "@krikbuzz/shared";
import { env } from "./env.js";
import authRouter from "./routes/auth.routes.js";
import { authenticate } from "./middleware/auth.middleware.js";
import matchRouter from "./routes/match.routes.js";
import ballRouter from "./routes/ball.routes.js";
import predictionRouter from "./routes/prediction.routes.js";
import chatRouter from "./routes/chat.routes.js";
import aiRouter from "./routes/ai.routes.js";
import adminRouter from "./routes/admin.routes.js";

/**
 * Builds and configures the Express application.
 * Separated from src/index.ts so tests can start the app on an ephemeral port.
 */
export function createApp(): Express {
  const app = express();

  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
    })
  );
  app.use(express.json());

  // Temporary root route confirming the API server is running.
  app.get("/", (_req: Request, res: Response) => {
    res.json({
      name: "Krikbuzz Live API",
      version: "0.1.0",
      health: "/api/health",
    });
  });

  // Health check endpoint — must return exactly {"status":"ok"}.
  app.get("/api/health", (_req: Request, res: Response<HealthResponse>) => {
    res.status(200).json({ status: "ok" });
  });

  // Auth routes
  app.use("/api/auth", authRouter);

  // Match routes
  app.use("/api/matches", matchRouter);

  // Prediction routes
  app.use("/api/matches", predictionRouter);

  // Chat routes
  app.use("/api/matches", chatRouter);

  // AI routes (commentary, Q&A, summaries)
  app.use("/api/matches", aiRouter);

  // Ball routes
  app.use("/api/matches", ballRouter);

  // Admin routes (requires ADMIN role)
  app.use("/api/admin", adminRouter);

  // Protected: current user
  app.get("/api/auth/me", authenticate, (_req: Request, res: Response) => {
    const { user } = _req as Request & { user?: { id: string; name: string; email: string; role: string } };
    res.json({
      user: {
        id: user!.id,
        name: user!.name,
        email: user!.email,
        role: user!.role,
      },
    });
  });

  // Global error handler — never expose stack traces in production
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error("Unhandled server error:", err.message);
    res.status(500).json({
      error: env.NODE_ENV === "production" ? "Internal server error" : err.message,
    });
  });

  return app;
}