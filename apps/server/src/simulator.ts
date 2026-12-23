/**
 * Persistent Cricket Simulator
 * 
 * Responsibilities:
 * - Generate one delivery every ~3 seconds for the demo match
 * - Continue running even when no users are connected
 * - Resume from the latest persisted sequence number after a server restart
 * - Never restart sequence numbering at 1
 * - Prevent duplicate simulator instances within the same server process
 * - Persist each delivery before broadcasting it
 * - Handle database errors without crashing the entire server
 * - Use proper lifecycle management and graceful shutdown
 * 
 * Configuration via environment variables:
 * - SIMULATOR_ENABLED=true|false
 * - SIMULATOR_INTERVAL_MS=3000 (default)
 * - SIMULATOR_MATCH_ID=demo (default)
 */

import type { PrismaClient } from "./generated/prisma/client.js";
import { generateDelivery } from "./utils/matchengine.js";

// Simulation configuration interface
interface SimulatorConfig {
  enabled: boolean;
  intervalMs: number;
  matchId: string;
}

// Singleton instance tracking to prevent duplicate simulators
let simulatorInstance: Simulator | null = null;
let isShuttingDown = false;

/**
 * Simulator class - manages the persistent cricket simulation
 */
export class Simulator {
  private timerId: NodeJS.Timeout | null = null;
  private prisma: PrismaClient;
  public config: SimulatorConfig;
  private lastSeq: number = 0;

  /**
   * Create a new simulator instance
   * 
   * @param prisma Prisma client instance
   * @param matchId The match ID to simulate (default: "demo")
   */
  constructor(
    prisma: PrismaClient,
    matchId: string = "demo"
  ) {
    this.prisma = prisma;
    this.config = {
      enabled: process.env.SIMULATOR_ENABLED === "true",
      intervalMs: parseInt(process.env.SIMULATOR_INTERVAL_MS || "3000", 10),
      matchId: matchId || "demo",
    };

    // Validate that the match exists before starting
    this.validateMatchExists().catch((err) => {
      console.error("Simulator validation error:", err);
    });
  }

  /**
   * Validate that the match exists in the database
   */
  private async validateMatchExists(): Promise<void> {
    const match = await this.prisma.match.findUnique({
      where: { id: this.config.matchId },
    });

    if (!match) {
      console.error(`Simulator cannot start: match ${this.config.matchId} not found`);
      throw new Error(`Match ${this.config.matchId} not found`);
    }
  }

  /**
   * Start the simulator
   */
  start(): void {
    if (isShuttingDown) {
      console.log("Simulator shutdown in progress, not starting");
      return;
    }

    if (this.timerId) {
      console.log("Simulator already running, not starting again");
      return;
    }

    // Initialize sequence from persisted data
    this.initializeSequence().then(() => {
      // Start the timer for generating deliveries
      this.timerId = setInterval(() => {
        this.generateNextDelivery().catch((err) => {
          console.error("Error generating delivery:", err);
        });
      }, this.config.intervalMs);

      console.log(`Simulator started for match ${this.config.matchId} with ${this.config.intervalMs}ms interval`);
    }).catch((err) => {
      console.error("Failed to initialize simulator:", err);
      this.stop();
    });
  }

  /**
   * Initialize the sequence number from persisted data
   */
  private async initializeSequence(): Promise<void> {
    const maxBall = await this.prisma.ball.findFirst({
      where: { matchId: this.config.matchId },
      orderBy: { seq: "desc" },
      select: { seq: true },
    });

    this.lastSeq = maxBall?.seq || 0;
    console.log(`Simulator initialized: last sequence number = ${this.lastSeq}`);
  }

  /**
   * Generate and persist the next delivery
   */
  private async generateNextDelivery(): Promise<void> {
    // Check if still enabled
    if (!this.config.enabled) {
      this.stop();
      return;
    }

    // Generate the delivery using the match engine
    const delivery = generateDelivery(this.lastSeq);

    // Persist the delivery to the database before considering it "live"
    try {
      await this.prisma.ball.create({
        data: {
          matchId: this.config.matchId,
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

      // Update the last sequence number
      this.lastSeq = delivery.seq;

      console.log(`Generated delivery #${delivery.seq}: ${delivery.eventType}, ${delivery.runs} runs`);
    } catch (error) {
      console.error("Failed to persist delivery:", error);
      // Don't crash - just log and continue
    }
  }

  /**
   * Stop the simulator
   */
  stop(): void {
    isShuttingDown = true;

    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }

    console.log("Simulator stopped");
  }
}

/**
 * Get or create the singleton simulator instance
 * 
 * @param prisma Prisma client instance
 * @param matchId The match ID to simulate (default: "demo")
 * @returns The simulator instance
 */
export function getSimulatorInstance(
  prisma: PrismaClient,
  matchId: string = "demo"
): Simulator {
  // Return existing instance if it exists and has the same matchId
  if (simulatorInstance && simulatorInstance.config.matchId === matchId) {
    return simulatorInstance;
  }

  // Create a new instance and stop any existing one
  if (simulatorInstance) {
    simulatorInstance.stop();
  }

  simulatorInstance = new Simulator(prisma, matchId);
  simulatorInstance.start();

  return simulatorInstance;
}

/**
 * Initialize the simulator with configuration from environment variables
 * 
 * @param prisma Prisma client instance
 * @param matchId The match ID to simulate (default: "demo")
 */
export function initializeSimulator(
  prisma: PrismaClient,
  matchId: string = "demo"
): void {
  const enabled = process.env.SIMULATOR_ENABLED === "true";

  if (!enabled) {
    console.log("Simulator is disabled via environment variable");
    return;
  }

  const intervalMs = parseInt(process.env.SIMULATOR_INTERVAL_MS || "3000", 10);
  console.log(`Initializing simulator: enabled=${enabled}, interval=${intervalMs}ms, matchId=${matchId}`);

  getSimulatorInstance(prisma, matchId);
}

/**
 * Gracefully shutdown the simulator
 */
export function shutdownSimulator(): void {
  isShuttingDown = true;
  if (simulatorInstance) {
    simulatorInstance.stop();
    simulatorInstance = null;
  }
}