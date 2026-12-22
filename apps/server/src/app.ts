import express, { type Express, type Request, type Response } from "express";
import cors from "cors";
import type { HealthResponse } from "@krikbuzz/shared";
import { env } from "./env.js";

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
      phase: "Day 1 - Phase 1",
      health: "/api/health",
    });
  });

  // Health check endpoint — must return exactly {"status":"ok"}.
  app.get("/api/health", (_req: Request, res: Response<HealthResponse>) => {
    res.status(200).json({ status: "ok" });
  });

  return app;
}
