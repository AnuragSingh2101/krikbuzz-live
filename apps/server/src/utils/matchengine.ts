/**
 * Cricket Match Engine
 *
 * Generates realistic cricket deliveries with:
 * - Per-delivery wickets (0 or 1), NEVER cumulative
 * - Legal delivery progression (wides and no-balls do NOT advance ballNumber)
 * - 1-indexed overNumber and ballNumber (1..6)
 */

export type EventType =
  | "dot"
  | "single"
  | "double"
  | "triple"
  | "four"
  | "six"
  | "wide"
  | "no-ball"
  | "bye"
  | "leg-bye"
  | "wicket";

const EVENT_WEIGHTS: Record<Exclude<EventType, "wicket">, number> = {
  dot: 38,
  single: 22,
  double: 10,
  triple: 3,
  four: 14,
  six: 6,
  wide: 5,
  "no-ball": 3,
  bye: 2,
  "leg-bye": 2,
};

const EVENT_LIST = Object.keys(EVENT_WEIGHTS) as Array<Exclude<EventType, "wicket">>;

const EVENT_CUMULATIVE: number[] = (() => {
  const cumulative: number[] = [];
  let runningTotal = 0;
  for (const event of EVENT_LIST) {
    runningTotal += EVENT_WEIGHTS[event];
    cumulative.push(runningTotal);
  }
  return cumulative;
})();

function getRandomEventType(): Exclude<EventType, "wicket"> {
  const totalWeight = EVENT_CUMULATIVE[EVENT_CUMULATIVE.length - 1] ?? 1;
  const random = Math.random() * totalWeight;
  let index = 0;
  while (index < EVENT_CUMULATIVE.length && (EVENT_CUMULATIVE[index] ?? 0) < random) {
    index++;
  }
  return EVENT_LIST[index] ?? "dot";
}

function getEventRuns(eventType: EventType): number {
  const baseRuns: Record<EventType, number> = {
    dot: 0,
    single: 1,
    double: 2,
    triple: 3,
    four: 4,
    six: 6,
    wide: 1,
    "no-ball": 1,
    bye: 1,
    "leg-bye": 1,
    wicket: 0,
  };
  return baseRuns[eventType] ?? 0;
}

export function isLegalEventType(eventType: EventType): boolean {
  return eventType !== "wide" && eventType !== "no-ball";
}

function getExtraType(eventType: EventType): string {
  switch (eventType) {
    case "wide":
      return "wide";
    case "no-ball":
      return "no-ball";
    case "bye":
      return "bye";
    case "leg-bye":
      return "leg-bye";
    default:
      return "0";
  }
}

export interface GeneratedDelivery {
  seq: number;
  innings: number;
  overNumber: number;
  ballNumber: number;
  batter: string;
  bowler: string;
  runs: number;
  extras: number;
  wickets: number; // Strictly 0 or 1 for THIS delivery
  eventType: EventType;
  legalDelivery: boolean;
  extraType: string;
}

export interface LastBallInfo {
  innings: number;
  overNumber: number;
  ballNumber: number;
  legalDelivery?: boolean;
  wickets?: number;
  eventType?: EventType;
}

/**
 * Generates a single delivery in a T20 match.
 *
 * Wickets returned are strictly per-delivery (0 or 1), NOT cumulative.
 * Callers (e.g. simulator.ts) are responsible for checking innings completion
 * (120 legal balls, 10 wickets, or target reached) before calling for the next ball.
 */
export function generateDelivery(lastSeq: number, lastBallInfo?: LastBallInfo): GeneratedDelivery {
  const seq = lastSeq + 1;
  const innings = lastBallInfo?.innings ?? 1;

  // Determine the event type first so we know whether it is legal.
  const baseEvent = getRandomEventType();
  const legalDelivery = isLegalEventType(baseEvent);
  const isWicket = legalDelivery && Math.random() < 0.04; // ~4% wicket rate on legal balls
  const eventType: EventType = isWicket ? "wicket" : baseEvent;

  // 1-indexed over/ball progression: only legal deliveries advance ballNumber.
  let overNumber = lastBallInfo?.overNumber && lastBallInfo.overNumber >= 1 ? lastBallInfo.overNumber : 1;
  let ballNumber = lastBallInfo?.ballNumber ?? 0;

  if (legalDelivery) {
    ballNumber += 1;
    if (ballNumber > 6) {
      overNumber += 1;
      ballNumber = 1;
    }
  } else if (ballNumber < 1) {
    ballNumber = 1;
  }

  const runs = isWicket ? 0 : getEventRuns(eventType);
  const extras = legalDelivery ? 0 : 1;

  const batters = ["R. Sharma", "V. Kohli", "S. Rahul", "K. Pollard", "A. Russell"];
  const bowlers = ["M. Starc", "J. Archer", "L. Ngidi", "K. Maharaj", "H. Patel"];

  const batterIndex = (overNumber - 1) % batters.length;
  const bowlerIndex = overNumber % bowlers.length;

  return {
    seq,
    innings,
    overNumber,
    ballNumber,
    batter: batters[batterIndex] ?? "R. Sharma",
    bowler: bowlers[bowlerIndex] ?? "M. Starc",
    runs,
    extras,
    wickets: isWicket ? 1 : 0,
    eventType,
    legalDelivery,
    extraType: getExtraType(eventType),
  };
}

export function countLegalDeliveries(balls: Array<{ eventType: string | null }>): number {
  return balls.filter((b) => b.eventType !== "wide" && b.eventType !== "no-ball").length;
}

export function formatOversFromLegal(legalBalls: number): string {
  if (legalBalls <= 0) return "0.0";
  const overs = Math.floor(legalBalls / 6);
  const remainingBalls = legalBalls % 6;
  return `${overs}.${remainingBalls}`;
}

export async function getNextSequence(
  prisma: import("../generated/prisma/client.js").PrismaClient,
  matchId: string
): Promise<number> {
  const maxBall = await prisma.ball.findFirst({
    where: { matchId },
    orderBy: { seq: "desc" },
    select: { seq: true },
  });

  return (maxBall?.seq ?? 0) + 1;
}
