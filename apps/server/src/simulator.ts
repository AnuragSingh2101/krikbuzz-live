/**
 * Persistent Cricket Simulator
 *
 * Generates deliveries on an interval, persists them to PostgreSQL,
 * broadcasts them over WebSocket, triggers async AI commentary,
 * and scores completed-over predictions idempotently.
 */

import type { PrismaClient } from "./generated/prisma/client.js";
import { generateAndPersistCommentary } from "./ai/commentary.service.js";
import { generateDelivery } from "./utils/matchengine.js";
import { isOverComplete, scoreOverPredictions } from "./utils/predictions.js";
import { broadcastBall, broadcastPredictionScored } from "./ws.js";

export interface SimulatorStatus {
  running: boolean;
  matchId: string | null;
  intervalMs: number;
  lastSeq: number;
}

let simulatorInstance: Simulator | null = null;

export class Simulator {
  private timerId: NodeJS.Timeout | null = null;
  private prisma: PrismaClient;
  public readonly matchId: string;
  public readonly intervalMs: number;
  private lastSeq = 0;
  private running = false;

  constructor(prisma: PrismaClient, matchId: string, intervalMs?: number) {
    this.prisma = prisma;
    this.matchId = matchId;
    this.intervalMs =
      intervalMs ?? Math.max(500, parseInt(process.env.SIMULATOR_INTERVAL_MS || "3000", 10));
  }

  getStatus(): SimulatorStatus {
    return {
      running: this.running,
      matchId: this.matchId,
      intervalMs: this.intervalMs,
      lastSeq: this.lastSeq,
    };
  }

  async start(): Promise<void> {
    if (this.running) return;

    const match = await this.prisma.match.findUnique({
      where: { id: this.matchId },
      select: { id: true },
    });
    if (!match) {
      throw new Error(`Match ${this.matchId} not found`);
    }

    const maxBall = await this.prisma.ball.findFirst({
      where: { matchId: this.matchId },
      orderBy: { seq: "desc" },
      select: { seq: true },
    });
    this.lastSeq = maxBall?.seq ?? 0;

    this.running = true;
    this.timerId = setInterval(() => {
      void this.generateNextDelivery();
    }, this.intervalMs);

    console.log(
      `Simulator started for match ${this.matchId} (interval=${this.intervalMs}ms, lastSeq=${this.lastSeq})`
    );
  }

  private async generateNextDelivery(): Promise<void> {
    if (!this.running) return;

    try {
      const lastBall = await this.prisma.ball.findFirst({
        where: { matchId: this.matchId },
        orderBy: { seq: "desc" },
        select: { seq: true, innings: true, overNumber: true, ballNumber: true, wickets: true },
      });

      const currentSeq = lastBall?.seq ?? this.lastSeq;
      const delivery = generateDelivery(
        currentSeq,
        lastBall
          ? {
              innings: lastBall.innings,
              overNumber: lastBall.overNumber,
              ballNumber: lastBall.ballNumber,
              wickets: lastBall.wickets,
            }
          : undefined
      );

      const saved = await this.prisma.ball.create({
        data: {
          matchId: this.matchId,
          seq: delivery.seq,
          innings: delivery.innings,
          overNumber: delivery.overNumber,
          ballNumber: delivery.ballNumber,
          batter: delivery.batter,
          bowler: delivery.bowler,
          runs: delivery.runs,
          extras: delivery.extras,
          wickets: delivery.wickets,
          eventType: delivery.eventType,
          legalDelivery: delivery.legalDelivery,
        },
      });

      this.lastSeq = saved.seq;

      // 1. Broadcast ball immediately
      broadcastBall(this.matchId, saved.seq, saved);

      // 2. Schedule async AI commentary (never blocks simulator)
      void generateAndPersistCommentary(this.prisma, saved);

      // 3. Score predictions if the over is now complete
      const overBalls = await this.prisma.ball.findMany({
        where: {
          matchId: this.matchId,
          innings: saved.innings,
          overNumber: saved.overNumber,
        },
        select: { runs: true, legalDelivery: true, eventType: true },
      });

      if (isOverComplete(overBalls, false)) {
        const result = await scoreOverPredictions(
          this.prisma,
          this.matchId,
          saved.innings,
          saved.overNumber
        );
        if (result.scoredCount > 0) {
          broadcastPredictionScored(
            this.matchId,
            saved.innings,
            saved.overNumber,
            result.actualRuns
          );
        }
      }
    } catch (error) {
      console.error("Simulator delivery failed:", (error as Error).message);
    }
  }

  stop(): void {
    this.running = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    console.log("Simulator stopped");
  }
}

export async function startSimulator(
  prisma: PrismaClient,
  matchId: string,
  intervalMs?: number
): Promise<SimulatorStatus> {
  if (simulatorInstance) {
    if (simulatorInstance.matchId === matchId && simulatorInstance.getStatus().running) {
      return simulatorInstance.getStatus();
    }
    simulatorInstance.stop();
  }

  simulatorInstance = new Simulator(prisma, matchId, intervalMs);
  await simulatorInstance.start();
  return simulatorInstance.getStatus();
}

export function getSimulatorStatus(): SimulatorStatus {
  if (!simulatorInstance) {
    return { running: false, matchId: null, intervalMs: 3000, lastSeq: 0 };
  }
  return simulatorInstance.getStatus();
}

export function initializeSimulator(prisma: PrismaClient, matchId?: string): void {
  if (process.env.SIMULATOR_ENABLED !== "true") {
    console.log("Simulator is disabled (set SIMULATOR_ENABLED=true to auto-start).");
    return;
  }

  const targetMatchId = matchId ?? process.env.SIMULATOR_MATCH_ID;
  if (!targetMatchId) {
    console.warn("SIMULATOR_ENABLED=true but SIMULATOR_MATCH_ID is not set.");
    return;
  }

  void startSimulator(prisma, targetMatchId).catch((err) => {
    console.error("Failed to start simulator:", (err as Error).message);
  });
}

export function shutdownSimulator(): void {
  if (simulatorInstance) {
    simulatorInstance.stop();
    simulatorInstance = null;
  }
}
