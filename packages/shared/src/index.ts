/**
 * Shared types and interfaces used by both @krikbuzz/web and @krikbuzz/server.
 * Keeping these in one package prevents drift between API responses and UI props.
 */

/** Exact payload returned by GET /api/health. */
export interface HealthResponse {
  status: "ok";
}

export type MatchFormat = "T20" | "ODI" | "TEST";

export type MatchStatus = "UPCOMING" | "LIVE" | "INNINGS_BREAK" | "COMPLETED";

export interface TeamScoreSummary {
  code: string;
  name: string;
  runs: number;
  wickets: number;
  overs: string;
}

/**
 * Lightweight match card representation.
 * Used for demo placeholders and match listings.
 */
export interface MatchSummary {
  id: string;
  series: string;
  format: MatchFormat;
  status: MatchStatus;
  venue: string;
  statusText: string;
  homeTeam: TeamScoreSummary;
  awayTeam: TeamScoreSummary;
  isDemo: boolean;
}

/** Prediction bucket values. */
export const PREDICTION_BUCKETS = ["0-5", "6-10", "11+"] as const;

/** Mapping of bucket index to bucket string. */
export type PredictionBucket = (typeof PREDICTION_BUCKETS)[number];

/** A single prediction record. */
export interface PredictionItem {
  id: string;
  userId: string;
  matchId: string;
  innings: number;
  overNumber: number;
  bucket: PredictionBucket;
  actualRuns?: number;
  actualBucket?: PredictionBucket;
  points: number;
  scored: boolean;
  scoredAt?: Date;
  createdAt: Date;
}

/** Aggregated leaderboard entry. */
export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  points: number;
  predictions: number;
  correctPredictions: number;
}

/** Full leaderboard response with pagination. */
export interface LeaderboardResponse {
  leaderboard: LeaderboardEntry[];
  page: number;
  limit: number;
  total: number;
}

/** Event emitted when predictions are scored via WebSocket. */
export interface PredictionScoredEvent {
  type: "prediction_scored";
  matchId: string;
  innings: number;
  over: number;
  actualRuns: number;
}
