import type { PrismaClient } from "../generated/prisma/client.js";
import { generateBallCommentary } from "./ai-provider.js";
import { broadcastCommentary } from "../ws.js";

export interface PersistedBallForCommentary {
  id: string;
  matchId: string;
  seq: number;
  innings: number;
  overNumber: number;
  ballNumber: number;
  batter: string | null;
  bowler: string | null;
  runs: number;
  extras: number;
  eventType: string | null;
}

const inFlightBallIds = new Set<string>();

/**
 * Generates, persists, and broadcasts commentary for an already-persisted ball.
 * Prevents duplicate commentary for the same ballId and never throws into callers.
 */
export async function generateAndPersistCommentary(
  prisma: PrismaClient,
  ball: PersistedBallForCommentary,
  currentScore?: { runs: number; wickets: number; overs: string },
  wicketsFallen?: number
): Promise<void> {
  if (inFlightBallIds.has(ball.id)) return;
  inFlightBallIds.add(ball.id);

  try {
    const existing = await prisma.commentary.findFirst({
      where: { matchId: ball.matchId, ballId: ball.id },
      select: { id: true },
    });
    if (existing) return;

    const text = await generateBallCommentary(
      ball.matchId,
      ball.seq,
      ball.innings,
      ball.overNumber,
      ball.ballNumber,
      ball.batter,
      ball.bowler,
      ball.runs,
      ball.extras,
      ball.eventType,
      currentScore,
      wicketsFallen
    );

    const saved = await prisma.commentary.create({
      data: {
        matchId: ball.matchId,
        ballId: ball.id,
        text,
      },
      select: { id: true, text: true, createdAt: true },
    });

    broadcastCommentary(ball.matchId, ball.seq, {
      id: saved.id,
      text: saved.text,
      createdAt: saved.createdAt.toISOString(),
    });
  } catch (error) {
    console.warn("Async commentary generation failed:", (error as Error).message);
  } finally {
    inFlightBallIds.delete(ball.id);
  }
}
