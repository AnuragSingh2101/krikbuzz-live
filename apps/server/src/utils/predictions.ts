/**
 * Prediction Rules & Scoring Utilities
 *
 * Bucket mapping:
 * - 0–5  → "0-5"  (index 0)
 * - 6–10 → "6-10" (index 1)
 * - 11+  → "11+"  (index 2)
 *
 * Points formula using absolute index difference:
 * - Exact bucket (diff === 0) → 10 points
 * - Adjacent bucket (diff === 1) → 3 points
 * - Non-adjacent (diff >= 2) → 0 points
 */

import type { PrismaClient } from "../generated/prisma/client.js";

export type PredictionBucket = "0-5" | "6-10" | "11+";

const BUCKET_INDEX: Record<PredictionBucket, number> = {
  "0-5": 0,
  "6-10": 1,
  "11+": 2,
};

export interface BallLike {
  runs: number;
  legalDelivery?: boolean;
  eventType?: string | null;
}

/** Map a runs value to a bucket string ("0-5", "6-10", or "11+"). */
export function mapRunsToBucket(runs: number): PredictionBucket {
  if (runs >= 11) return "11+";
  if (runs >= 6) return "6-10";
  return "0-5";
}

/** Calculate points from the absolute difference between predicted and actual bucket indexes. */
export function calculatePoints(predictedBucket: string, actualBucket: string): number {
  const predictedIndex = BUCKET_INDEX[predictedBucket as PredictionBucket];
  const actualIndex = BUCKET_INDEX[actualBucket as PredictionBucket];
  if (predictedIndex === undefined || actualIndex === undefined) {
    return 0;
  }
  const diff = Math.abs(predictedIndex - actualIndex);
  if (diff === 0) return 10;
  if (diff === 1) return 3;
  return 0;
}

/** Count legal deliveries in an over using legalDelivery flag (or eventType fallback). */
export function countLegalBalls(balls: BallLike[]): number {
  let count = 0;
  for (const ball of balls) {
    if (typeof ball.legalDelivery === "boolean") {
      if (ball.legalDelivery) count++;
    } else if (ball.eventType !== "wide" && ball.eventType !== "no-ball") {
      count++;
    }
  }
  return count;
}

/** Determine whether an over is complete (6+ legal deliveries or innings ended). */
export function isOverComplete(balls: BallLike[], inningsEnded = false): boolean {
  return inningsEnded || countLegalBalls(balls) >= 6;
}

/** Calculate total runs in an over (ball.runs already includes extras). */
export function sumOverRuns(balls: Array<{ runs: number }>): number {
  return balls.reduce((sum, ball) => sum + ball.runs, 0);
}

/** Calculate actual runs from persisted Ball rows for a specific match, innings, and over. */
export async function calculateOverRuns(
  prisma: PrismaClient,
  matchId: string,
  innings: number,
  overNumber: number
): Promise<number> {
  const balls = await prisma.ball.findMany({
    where: { matchId, innings, overNumber },
    select: { runs: true },
  });
  return sumOverRuns(balls);
}

/**
 * Idempotently score all unscored predictions for a completed over inside a transaction.
 * Conditional updateMany (where: { id, scoredAt: null }) guarantees a prediction is never scored twice.
 */
export async function scoreOverPredictions(
  prisma: PrismaClient,
  matchId: string,
  innings: number,
  overNumber: number,
  options: { inningsEnded?: boolean } = {}
): Promise<{ scoredCount: number; actualRuns: number; actualBucket: PredictionBucket }> {
  return prisma.$transaction(async (tx) => {
    const balls = await tx.ball.findMany({
      where: { matchId, innings, overNumber },
      select: { runs: true, legalDelivery: true, eventType: true },
    });

    const actualRuns = sumOverRuns(balls);
    const actualBucket = mapRunsToBucket(actualRuns);

    if (!isOverComplete(balls, options.inningsEnded ?? false)) {
      return { scoredCount: 0, actualRuns, actualBucket };
    }

    const pending = await tx.prediction.findMany({
      where: { matchId, innings, overNumber, scoredAt: null },
      select: { id: true, bucket: true },
    });

    if (pending.length === 0) {
      return { scoredCount: 0, actualRuns, actualBucket };
    }

    const now = new Date();
    let scoredCount = 0;

    for (const pred of pending) {
      const points = calculatePoints(pred.bucket, actualBucket);
      const updated = await tx.prediction.updateMany({
        where: { id: pred.id, scoredAt: null },
        data: {
          actualRuns,
          actualBucket,
          points,
          scoredAt: now,
        },
      });
      scoredCount += updated.count;
    }

    return { scoredCount, actualRuns, actualBucket };
  });
}
