/**
 * Cricket Match Engine
 * 
 * Responsibilities:
 * - Generate cricket deliveries with realistic event types
 * - Maintain innings and over progression
 * - Calculate legal-ball progression
 * - Track runs, wickets, and extras
 * - Handle over transitions
 * - Handle innings transitions
 * - Generate realistic event types
 * 
 * Legal delivery rules:
 * - Wides and no-balls do not count as legal deliveries
 * - Byes and leg-byes count as legal deliveries
 * - Overs are calculated from legal deliveries only
 */

// Event types supported by the engine
export type EventType = 
  | "dot"      // Dot ball: no runs, legal delivery
  | "single"   // Single: 1 run, legal delivery
  | "double"   // Double: 2 runs, legal delivery
  | "triple"   // Triple: 3 runs, legal delivery
  | "four"     // Four: 4 runs, boundary, scoring shot
  | "six"      // Six: 6 runs, boundary, clearing the boundary
  | "wide"     // Wide: illegal delivery, 1 extra run, does not count as legal
  | "no-ball"  // No-ball: illegal delivery, 1 extra run, does not count as legal
  | "bye"      // Bye: leg byes, 1+ runs, counts as legal delivery
  | "leg-bye"; // Leg-bye: battsman evades ball, 1+ runs, counts as legal delivery

// Event configuration: probability weights for each event type
const EVENT_WEIGHTS: Record<EventType, number> = {
  "dot": 40,
  "single": 20,
  "double": 10,
  "triple": 5,
  "four": 15,
  "six": 8,
  "wide": 8,
  "no-ball": 5,
  "bye": 3,
  "leg-bye": 1,
};

const EVENT_LIST = Object.keys(EVENT_WEIGHTS) as EventType[];

// Cumulative weights for random selection
const EVENT_CUMULATIVE: number[] = (() => {
  const cumulative: number[] = [];
  let runningTotal = 0;
  for (const event of EVENT_LIST) {
    runningTotal += EVENT_WEIGHTS[event];
    cumulative.push(runningTotal);
  }
  return cumulative;
})();

// Get a random event type based on weights
function getRandomEventType(): EventType {
  const totalWeight = EVENT_CUMULATIVE[EVENT_CUMULATIVE.length - 1] ?? 1;
  const random = Math.random() * totalWeight;
  let index = 0;
  while (index < EVENT_CUMULATIVE.length && (EVENT_CUMULATIVE[index] ?? 0) < random) {
    index++;
  }
  return EVENT_LIST[index] ?? "dot";
}

// Get the run value for an event type
function getEventRuns(eventType: EventType, extras: number): number {
  const baseRuns: Record<EventType, number> = {
    "dot": 0,
    "single": 1,
    "double": 2,
    "triple": 3,
    "four": 4,
    "six": 6,
    "wide": 1, // Wide adds 1 extra run
    "no-ball": 1, // No-ball adds 1 extra run (plus potential free hit/penalty)
    "bye": 1, // Bye can be 1, 2, or 3 runs
    "leg-bye": 1, // Leg-bye can be 1 or 2 runs
  };
  return (baseRuns[eventType] || 0) + (extras || 0);
}

// Determine if an event type is a legal delivery
// Legal deliveries: dot, single, double, triple, four, six, bye, leg-bye
// Illegal deliveries: wide, no-ball
function isLegalDelivery(eventType: EventType): boolean {
  return !["wide", "no-ball"].includes(eventType);
}

// Determine the extra type for an event
function getExtraType(eventType: EventType): string {
  switch (eventType) {
    case "wide": return "wide";
    case "no-ball": return "no-ball";
    case "bye": return "bye";
    case "leg-bye": return "leg-bye";
    default: return "0";
  }
}

/**
 * Generate a single delivery in a match.
 * 
 * @param lastSeq Last sequence number (or 0 if starting fresh)
 * @param lastBallInfo Information about the last ball bowled (optional)
 * @returns The generated delivery
 */
export function generateDelivery(
  lastSeq: number,
  lastBallInfo?: {
    innings: number;
    overNumber: number;
    ballNumber: number;
    wickets: number;
    eventType?: EventType;
  }
): {
  seq: number;
  innings: number;
  overNumber: number;
  ballNumber: number;
  batter: string;
  bowler: string;
  runs: number;
  extras: number;
  wickets: number;
  eventType: EventType;
  legalDelivery: boolean;
  extraType: string;
} {
  const seq = lastSeq + 1;

  // Determine innings - keep the same innings unless we've passed a transition point
  let innings = lastBallInfo?.innings || 1;

  // Determine over progression
  // An over has 6 legal deliveries. Wides and no-balls don't count toward over progression
  let overNumber = (lastBallInfo?.overNumber || 0);
  let ballNumber = (lastBallInfo?.ballNumber || 0) + 1;
  const constWickets = lastBallInfo?.wickets || 0;

  // Reset ballNumber if a new over starts
  if (ballNumber > 6) {
    overNumber++;
    ballNumber = 1;
  }

  // Innings transition after 20 overs in T20 format
  if (overNumber > 20) {
    innings = innings === 1 ? 2 : 1;
    overNumber = 1;
    ballNumber = 1;
  }

  // Generate the event type based on weighted probabilities
  const eventType = getRandomEventType();
  
  // Calculate runs and extras
  const runs = getEventRuns(eventType, 0);
  const extrasValue = isLegalDelivery(eventType) ? 0 : 1; // Wide/no-ball add 1 extra
  const wicket = isLegalDelivery(eventType) && Math.random() < 0.02 ? 1 : 0; // 2% chance of wicket on legal delivery
  
  // Update wickets if applicable
  const newWickets = wicket ? (constWickets + 1) : constWickets;

  // Determine the batter and bowler (for simplicity, rotate batters)
  const batters = ["R. Sharma", "V. Kohli", "S. Rahul", "K. Pollard", "A. Russell"];
  const bowlers = ["M. Starc", "J. Archer", "L. Ngidi", "K. Maharaj", "H. Patel"];
  
  const batterIndex = (lastBallInfo?.overNumber || 0) % batters.length;
  const bowlerIndex = ((lastBallInfo?.overNumber || 0) + 1) % bowlers.length;

  const batter = batters[batterIndex] ?? "R. Sharma";
  const bowler = bowlers[bowlerIndex] ?? "M. Starc";

  // Determine extra type
  const extraType = getExtraType(eventType);

  return {
    seq,
    innings,
    overNumber,
    ballNumber,
    batter,
    bowler,
    runs,
    extras: extrasValue,
    wickets: newWickets,
    eventType,
    legalDelivery: isLegalDelivery(eventType),
    extraType,
  };
}

/**
 * Calculate the number of legal deliveries in a sequence of balls.
 * Legal deliveries are those where eventType ∉ {"wide", "no-ball"}.
 * 
 * @param balls Array of ball data with eventType
 * @returns Number of legal deliveries
 */
export function countLegalDeliveries(balls: Array<{ eventType: string }>): number {
  return balls.filter((b) => !["wide", "no-ball"].includes(b.eventType)).length;
}

/**
 * Calculate overs from legal deliveries.
 * Format: "X.Y" where X = completed overs, Y = balls (0-5)
 * 
 * @param legalBalls Number of legal deliveries
 * @returns Formatted overs string
 */
export function formatOversFromLegal(legalBalls: number): string {
  if (legalBalls <= 0) return "0.0";
  const overs = Math.floor(legalBalls / 6);
  const remainingBalls = legalBalls % 6;
  return `${overs}.${remainingBalls}`;
}

/**
 * Get the next sequence number for a match.
 * This reads the maximum seq from persisted balls and adds 1.
 * 
 * @param prisma Prisma client instance
 * @param matchId Match ID
 * @returns Next sequence number
 */
export async function getNextSequence(
  prisma: import("../generated/prisma/client.js").PrismaClient,
  matchId: string
): Promise<number> {
  const maxBall = await prisma.ball.findFirst({
    where: { matchId },
    orderBy: { seq: "desc" },
    select: { seq: true },
  });

  return (maxBall?.seq || 0) + 1;
}
