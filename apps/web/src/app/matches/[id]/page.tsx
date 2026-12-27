"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowLeft, Loader2, MapPin, RefreshCw, Wifi } from "lucide-react";
import { AiAssistantPanel } from "@/components/AiAssistantPanel";
import { ChatPanel } from "@/components/ChatPanel";
import { LeaderboardPanel } from "@/components/LeaderboardPanel";
import { PredictionPanel } from "@/components/PredictionPanel";
import { env } from "@/lib/env";

interface MatchDetail {
  id: string;
  title: string;
  teamA: string;
  teamB: string;
  status: string;
  venue: string | null;
  currentInnings: string | null;
  ballCount: number;
}

interface BatterStat {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
}

interface BowlerStat {
  name: string;
  balls: number;
  overs: string;
  runs: number;
  wickets: number;
  economy: number;
}

interface InningsScorecard {
  innings: number;
  totalRuns: number;
  totalWickets: number;
  legalOvers: number;
  legalBalls: number;
  runRate: number;
  requiredRate: number | null;
  latestSeq: number;
  batters: BatterStat[];
  bowlers: BowlerStat[];
}

interface ScorecardResponse {
  matchId: string;
  matchTitle: string;
  innings: InningsScorecard[];
}

interface BallItem {
  id: string;
  seq: number;
  overNumber: number;
  ballNumber: number;
  runs: number;
  wickets: number;
  eventType: string | null;
  legalDelivery: boolean;
}

function formatBallBadge(ball: BallItem): { label: string; className: string } {
  if (ball.wickets > 0 || ball.eventType === "wicket") {
    return { label: "W", className: "bg-live text-bg-primary border-live" };
  }
  if (ball.eventType === "wide") {
    return { label: "Wd", className: "bg-transparent text-warning border-warning" };
  }
  if (ball.eventType === "no-ball") {
    return { label: "Nb", className: "bg-transparent text-warning border-warning" };
  }
  if (ball.runs === 6) {
    return { label: "6", className: "bg-accent text-bg-primary border-accent" };
  }
  if (ball.runs === 4) {
    return { label: "4", className: "bg-info text-bg-primary border-info" };
  }
  if (ball.runs === 0) {
    return { label: "•", className: "bg-transparent text-text-secondary border-border-strong" };
  }
  return {
    label: String(ball.runs),
    className: "bg-transparent text-text-primary border-border-strong",
  };
}

export default function MatchDetailPage() {
  const params = useParams<{ id: string }>();
  const matchId = params.id;

  const [match, setMatch] = useState<MatchDetail | null>(null);
  const [scorecard, setScorecard] = useState<ScorecardResponse | null>(null);
  const [recentBalls, setRecentBalls] = useState<BallItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [wsConnected, setWsConnected] = useState(false);
  const [authToken, setAuthToken] = useState<string | undefined>(undefined);
  const [currentUserId, setCurrentUserId] = useState<string | undefined>(undefined);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    const syncAuth = () => {
      try {
        const token = localStorage.getItem("krikbuzz_token") ?? undefined;
        const rawUser = localStorage.getItem("krikbuzz_user");
        const parsed = rawUser ? (JSON.parse(rawUser) as { id?: string }) : undefined;
        setAuthToken(token);
        setCurrentUserId(parsed?.id);
      } catch {
        setAuthToken(undefined);
        setCurrentUserId(undefined);
      }
    };
    syncAuth();
    window.addEventListener("krikbuzz-auth-change", syncAuth);
    return () => window.removeEventListener("krikbuzz-auth-change", syncAuth);
  }, []);

  const loadData = useCallback(
    async (silent = false) => {
      if (!matchId) return;
      const reqId = ++requestSeqRef.current;

      if (silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
        setError(null);
      }

      try {
        const matchRes = await fetch(`${env.NEXT_PUBLIC_API_URL}/api/matches/${matchId}`);
        if (!matchRes.ok) {
          throw new Error(`Match not found (${matchRes.status})`);
        }
        const matchData = (await matchRes.json()) as MatchDetail;

        const [scRes, ballsRes] = await Promise.all([
          fetch(`${env.NEXT_PUBLIC_API_URL}/api/matches/${matchId}/scorecard`),
          fetch(`${env.NEXT_PUBLIC_API_URL}/api/matches/${matchId}/balls?since=0&limit=100`),
        ]);

        // Discard stale out-of-order responses.
        if (reqId !== requestSeqRef.current) return;

        setMatch(matchData);

        if (scRes.ok) {
          const scData = (await scRes.json()) as ScorecardResponse;
          setScorecard(scData);
        }

        if (ballsRes.ok) {
          const ballsData = (await ballsRes.json()) as { balls?: BallItem[] };
          const allBalls = Array.isArray(ballsData.balls) ? ballsData.balls : [];
          setRecentBalls(allBalls.slice(-18));
        }
      } catch (err) {
        if (reqId !== requestSeqRef.current) return;
        // Preserve last known match state on transient background errors.
        if (!silent) {
          setError(err instanceof Error ? err.message : "Failed to load match");
        }
      } finally {
        if (reqId === requestSeqRef.current) {
          if (silent) {
            setIsRefreshing(false);
          } else {
            setIsLoading(false);
          }
        }
      }
    },
    [matchId]
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!matchId) return;
    const wsBase = env.NEXT_PUBLIC_API_URL.replace(/^http/, "ws");
    const socket = new WebSocket(`${wsBase}/ws?matchId=${encodeURIComponent(matchId)}`);

    socket.onopen = () => setWsConnected(true);
    socket.onclose = () => setWsConnected(false);
    socket.onerror = () => setWsConnected(false);
    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(String(event.data)) as { type?: string };
        if (
          data.type === "ball" ||
          data.type === "prediction_scored" ||
          data.type === "commentary"
        ) {
          void loadData(true);
          setRefreshKey((k) => k + 1);
        }
      } catch {
        // Ignore non-JSON frames.
      }
    };

    return () => {
      socket.close();
    };
  }, [matchId, loadData]);

  const isLive = match?.status.toUpperCase() === "LIVE";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/matches"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-text-secondary transition-colors duration-[160ms] hover:text-text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Matches
        </Link>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-[6px] border px-2.5 text-xs font-medium ${
              wsConnected
                ? "border-success/40 bg-success/10 text-success"
                : "border-border-subtle bg-bg-secondary text-text-muted"
            }`}
          >
            <Wifi className="h-3.5 w-3.5" />
            {wsConnected ? "Live WS" : "Offline"}
          </span>

          <button
            type="button"
            onClick={() => {
              void loadData(Boolean(match));
              setRefreshKey((k) => k + 1);
            }}
            disabled={isRefreshing}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] border border-border-control px-3 text-xs font-medium text-text-primary transition-colors duration-[160ms] hover:bg-bg-elevated disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {isLoading && !match && (
        <div className="py-12 text-center">
          <Loader2 className="mx-auto mb-3 h-7 w-7 animate-spin text-accent" />
          <p className="text-sm text-text-secondary">Loading match centre…</p>
        </div>
      )}

      {error && !match && (
        <div className="rounded-[10px] border border-border-strong bg-bg-secondary p-6 text-center">
          <AlertCircle className="mx-auto mb-2 h-6 w-6 text-warning" />
          <p className="text-sm font-medium text-text-primary">Failed to load match</p>
          <p className="mt-1 text-xs text-text-secondary">{error}</p>
        </div>
      )}

      {match && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          {/* Wide left column: Scoreboard + Ball timeline + Scorecard */}
          <div className="space-y-6">
            {/* 1. Scoreboard (14px radius) */}
            <section
              className={`rounded-[14px] border border-border-strong bg-bg-secondary p-6 ${
                isLive ? "border-l-[3px] border-l-live" : ""
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-4">
                <div>
                  <h1 className="font-display text-[28px] font-extrabold leading-tight tracking-tight text-text-primary sm:text-[36px]">
                    {match.title}
                  </h1>
                  <p className="mt-1 text-sm text-text-secondary">
                    {match.teamA} vs {match.teamB}
                  </p>
                </div>
                {isLive ? (
                  <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-live px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-bg-primary">
                    <span className="live-dot h-2 w-2 rounded-full bg-bg-primary" />
                    Live
                  </span>
                ) : (
                  <span className="rounded-[6px] border border-border-strong bg-bg-tertiary px-2.5 py-1 text-xs font-semibold uppercase tracking-wider text-text-secondary">
                    {match.status}
                  </span>
                )}
              </div>

              {scorecard && scorecard.innings.length > 0 ? (
                <div className="mt-5 grid gap-6 sm:grid-cols-2">
                  {scorecard.innings.map((inn, idx) => {
                    const overs = `${inn.legalOvers}.${inn.legalBalls % 6}`;
                    const isCurrentInnings = idx === scorecard.innings.length - 1;
                    return (
                      <div key={inn.innings} className="min-w-0">
                        <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
                          Innings {inn.innings}
                          {isCurrentInnings && isLive ? " · Current" : ""}
                        </p>
                        <p
                          className={`mt-1 font-mono font-bold tabular-nums leading-none ${
                            isCurrentInnings
                              ? "text-4xl text-text-primary sm:text-[52px]"
                              : "text-2xl text-text-secondary sm:text-3xl"
                          }`}
                        >
                          {inn.totalRuns}/{inn.totalWickets}
                        </p>
                        <p className="mt-2 font-mono text-xs tabular-nums text-text-secondary">
                          {overs} ov · CRR {inn.runRate.toFixed(2)}
                          {inn.requiredRate !== null ? ` · RRR ${inn.requiredRate.toFixed(2)}` : ""}
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-5 text-sm text-text-muted">
                  No ball-by-ball scorecard data recorded for this match yet.
                </p>
              )}

              {match.venue && (
                <p className="mt-5 flex items-center gap-1.5 border-t border-border-subtle pt-4 text-xs text-text-muted">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  {match.venue}
                </p>
              )}
            </section>

            {/* 2. Ball Timeline */}
            <section className="rounded-[10px] border border-border-strong bg-bg-secondary p-5">
              <div className="mb-3 flex items-center justify-between border-b border-border-subtle pb-3">
                <h2 className="font-display text-lg font-bold text-text-primary">Ball Timeline</h2>
                <span className="font-mono text-xs tabular-nums text-text-muted">
                  Last {recentBalls.length} balls
                </span>
              </div>
              {recentBalls.length > 0 ? (
                <div
                  role="list"
                  aria-label="Recent deliveries"
                  className="flex gap-2 overflow-x-auto pb-2"
                >
                  {recentBalls.map((ball, index) => {
                    const badge = formatBallBadge(ball);
                    const isNewest = index === recentBalls.length - 1;
                    const outcomeText =
                      ball.wickets > 0 || ball.eventType === "wicket"
                        ? "Wicket"
                        : ball.eventType === "wide"
                          ? "Wide"
                          : ball.eventType === "no-ball"
                            ? "No ball"
                            : `${ball.runs} run${ball.runs === 1 ? "" : "s"}`;
                    return (
                      <span
                        key={ball.id}
                        role="listitem"
                        aria-label={`Over ${ball.overNumber}.${ball.ballNumber}: ${outcomeText}`}
                        title={`Over ${ball.overNumber}.${ball.ballNumber} — ${outcomeText}`}
                        className={`inline-flex h-9 min-w-9 shrink-0 items-center justify-center rounded-full border px-2 font-mono text-xs font-bold tabular-nums ${badge.className} ${
                          isNewest ? "ring-2 ring-accent ring-offset-2 ring-offset-bg-secondary" : ""
                        }`}
                      >
                        {badge.label}
                      </span>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-text-muted">No deliveries recorded yet.</p>
              )}
            </section>

            {/* 3. Batters & Bowlers Tables */}
            {scorecard &&
              scorecard.innings.map((inn) => (
                <section
                  key={`tables-${inn.innings}`}
                  className="rounded-[10px] border border-border-strong bg-bg-secondary p-5 space-y-5"
                >
                  <h2 className="font-display text-lg font-bold text-text-primary border-b border-border-subtle pb-3">
                    Innings {inn.innings} Scorecard
                  </h2>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[420px] text-left text-[13px]">
                      <caption className="sr-only">
                        Innings {inn.innings} batting scorecard
                      </caption>
                      <thead>
                        <tr className="border-b border-border-subtle text-xs font-medium uppercase tracking-wider text-text-muted">
                          <th scope="col" className="py-2 pr-2">Batter</th>
                          <th scope="col" className="py-2 px-2 text-right">R</th>
                          <th scope="col" className="py-2 px-2 text-right">B</th>
                          <th scope="col" className="py-2 px-2 text-right">4s</th>
                          <th scope="col" className="py-2 px-2 text-right">6s</th>
                          <th scope="col" className="py-2 pl-2 text-right">SR</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-subtle">
                        {inn.batters.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-3 text-xs text-text-muted">
                              No batting data yet.
                            </td>
                          </tr>
                        ) : (
                          inn.batters.map((b) => (
                            <tr key={b.name}>
                              <td className="py-2 pr-2 font-medium text-text-primary">{b.name}</td>
                              <td className="py-2 px-2 text-right font-mono font-bold tabular-nums text-text-primary">
                                {b.runs}
                              </td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums text-text-secondary">
                                {b.balls}
                              </td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums text-text-secondary">
                                {b.fours}
                              </td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums text-text-secondary">
                                {b.sixes}
                              </td>
                              <td className="py-2 pl-2 text-right font-mono tabular-nums text-text-secondary">
                                {b.strikeRate.toFixed(1)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[380px] text-left text-[13px]">
                      <caption className="sr-only">
                        Innings {inn.innings} bowling scorecard
                      </caption>
                      <thead>
                        <tr className="border-b border-border-subtle text-xs font-medium uppercase tracking-wider text-text-muted">
                          <th scope="col" className="py-2 pr-2">Bowler</th>
                          <th scope="col" className="py-2 px-2 text-right">O</th>
                          <th scope="col" className="py-2 px-2 text-right">R</th>
                          <th scope="col" className="py-2 px-2 text-right">W</th>
                          <th scope="col" className="py-2 pl-2 text-right">ECON</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-subtle">
                        {inn.bowlers.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-3 text-xs text-text-muted">
                              No bowling data yet.
                            </td>
                          </tr>
                        ) : (
                          inn.bowlers.map((b) => (
                            <tr key={b.name}>
                              <td className="py-2 pr-2 font-medium text-text-primary">{b.name}</td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums text-text-secondary">
                                {b.overs}
                              </td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums text-text-secondary">
                                {b.runs}
                              </td>
                              <td className="py-2 px-2 text-right font-mono font-bold tabular-nums text-accent">
                                {b.wickets}
                              </td>
                              <td className="py-2 pl-2 text-right font-mono tabular-nums text-text-secondary">
                                {b.economy.toFixed(2)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}
          </div>

          {/* 380px right column: Predictions, AI Assistant, Chat, Leaderboard */}
          <div className="space-y-6">
            <PredictionPanel
              matchId={match.id}
              authToken={authToken}
              refreshKey={refreshKey}
              onSubmitted={() => setRefreshKey((k) => k + 1)}
            />
            <AiAssistantPanel matchId={match.id} authToken={authToken} />
            <ChatPanel
              matchId={match.id}
              authToken={authToken}
              currentUserId={currentUserId}
              refreshKey={refreshKey}
            />
            <LeaderboardPanel
              matchId={match.id}
              currentUserId={currentUserId}
              refreshKey={refreshKey}
            />
          </div>
        </div>
      )}
    </div>
  );
}
