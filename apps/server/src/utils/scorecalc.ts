/**
 * Cricket Score Calculation Utilities
 *
 * Based on the existing Ball model:
 * - runs: total runs scored (batter runs + extras)
 * - extras: byes, leg byes, wides, no-balls (default 0)
 * - wickets: wickets taken
 * - overNumber: over number (0-indexed for calculation)
 * - ballNumber: ball number within over (1-6)
 */

export interface BallData {
  id: string;
  seq: number;
  innings: number;
  overNumber: number;
  ballNumber: number;
  batter: string | null;
  bowler: string | null;
  runs: number; // total runs including extras
  extras: number; // byes + leg byes + wides + no-balls
  wickets: number;
  eventType: string | null;
}

export interface InningsSummary {
  innings: number;
  totalRuns: number;
  totalWickets: number;
  legalOvers: number;
  legalBalls: number;
  runRate: number;
  latestSeq: number;
  minOverNumber: number;
  maxOverNumber: number;
}

/**
 * Calculate innings summary from a list of balls.
 */
export function calculateInningsSummary(balls: BallData[]): InningsSummary {
  if (balls.length === 0) {
    return {
      innings: 1,
      totalRuns: 0,
      totalWickets: 0,
      legalOvers: 0,
      legalBalls: 0,
      runRate: 0,
      latestSeq: 0,
      minOverNumber: 0,
      maxOverNumber: 0,
    };
  }

  const sortedBalls = [...balls].sort((a, b) => a.seq - b.seq);
  const firstBall = sortedBalls[0]!;
  const lastBall = sortedBalls[sortedBalls.length - 1]!;

  const totalRuns = sortedBalls.reduce((sum, ball) => sum + ball.runs, 0);
  const totalWickets = sortedBalls.reduce((sum, ball) => sum + ball.wickets, 0);

  let legalBalls = 0;
  for (const ball of sortedBalls) {
    if (ball.eventType === "wide" || ball.eventType === "no-ball") {
      // Illegal delivery — do not increment legal ball count.
      continue;
    }
    legalBalls++;
  }

  const legalOvers = Math.floor(legalBalls / 6);
  const runRate = legalBalls > 0 ? (totalRuns / legalBalls) * 6 : 0;

  const overNumbers = sortedBalls.map((b) => b.overNumber);
  const minOverNumber = Math.min(...overNumbers);
  const maxOverNumber = Math.max(...overNumbers);

  return {
    innings: firstBall.innings,
    totalRuns,
    totalWickets,
    legalOvers,
    legalBalls,
    runRate,
    latestSeq: lastBall.seq,
    minOverNumber,
    maxOverNumber,
  };
}

/**
 * Format overs as "X.Y" where X is completed overs and Y is balls (0-5).
 */
export function formatOvers(balls: number): string {
  if (balls <= 0) return "0.0";

  const overs = Math.floor(balls / 6);
  const remainingBalls = balls % 6;

  return `${overs}.${remainingBalls}`;
}

/**
 * Calculate fall of wickets summary.
 */
export function calculateFallOfWickets(balls: BallData[]): Array<{
  over: string;
  ball: number;
  score: number;
  wickets: number;
}> {
  const sorted = [...balls].sort((a, b) => a.seq - b.seq);
  const wicketsFall: Array<{ seq: number; score: number; wickets: number }> = [];

  let cumulativeRuns = 0;
  let cumulativeWickets = 0;

  for (const ball of sorted) {
    cumulativeRuns += ball.runs;
    cumulativeWickets += ball.wickets;

    const lastFall = wicketsFall[wicketsFall.length - 1];
    if (ball.wickets > 0 || (lastFall && lastFall.wickets < cumulativeWickets)) {
      wicketsFall.push({
        seq: ball.seq,
        score: cumulativeRuns,
        wickets: cumulativeWickets,
      });
    }
  }

  return wicketsFall.map((fall) => ({
    over: formatOvers(fall.seq),
    ball: fall.seq,
    score: fall.score,
    wickets: fall.wickets,
  }));
}
