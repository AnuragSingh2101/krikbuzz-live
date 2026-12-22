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
 * Used for demo placeholders in Phase 1 and match listings later.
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
