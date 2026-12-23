"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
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

interface InningsScorecard {
  innings: number;
  totalRuns: number;
  totalWickets: number;
  legalOvers: number;
  legalBalls: number;
  runRate: number;
  latestSeq: number;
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
    return { label: "W", className: "bg-red-500/20 text-red-400 border-red-500/40" };
  }
  if (ball.eventType === "wide") {
    return { label: "Wd", className: "bg-amber-500/20 text-amber-300 border-amber-500/40" };
  }
  if (ball.eventType === "no-ball") {
    return { label: "Nb", className: "bg-amber-500/20 text-amber-300 border-amber-500/40" };
  }
  if (ball.runs === 6) {
    return { label: "6", className: "bg-turf-500/25 text-turf-300 border-turf-500/50" };
  }
  if (ball.runs === 4) {
    return { label: "4", className: "bg-sky-500/20 text-sky-300 border-sky-500/40" };
  }
  if (ball.runs === 0) {
    return { label: "•", className: "bg-slate-800 text-slate-300 border-slate-700" };
  }
  return { label: String(ball.runs), className: "bg-slate-800/80 text-white border-slate-700" };
}

export default function MatchDetailPage() {
  const params = useParams<{ id: string }>();
  const matchId = params.id;

  const [match, setMatch] = useState<MatchDetail | null>(null);
  const [scorecard, setScorecard] = useState<ScorecardResponse | null>(null);
  const [recentBalls, setRecentBalls] = useState<BallItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [wsConnected, setWsConnected] = useState(false);
  const [authToken, setAuthToken] = useState<string | undefined>(undefined);
  const [currentUserId, setCurrentUserId] = useState<string | undefined>(undefined);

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

  const loadData = useCallback(async () => {
    if (!matchId) return;
    setIsLoading(true);
    setError(null);
    try {
      const matchRes = await fetch(`${env.NEXT_PUBLIC_API_URL}/api/matches/${matchId}`);
      if (!matchRes.ok) {
        throw new Error(`Match not found (${matchRes.status})`);
      }
      const matchData = (await matchRes.json()) as MatchDetail;
      setMatch(matchData);

      const [scRes, ballsRes] = await Promise.all([
        fetch(`${env.NEXT_PUBLIC_API_URL}/api/matches/${matchId}/scorecard`),
        fetch(`${env.NEXT_PUBLIC_API_URL}/api/matches/${matchId}/balls?since=0&limit=100`),
      ]);

      if (scRes.ok) {
        const scData = (await scRes.json()) as ScorecardResponse;
        setScorecard(scData);
      } else {
        setScorecard(null);
      }

      if (ballsRes.ok) {
        const ballsData = (await ballsRes.json()) as { balls?: BallItem[] };
        const allBalls = Array.isArray(ballsData.balls) ? ballsData.balls : [];
        setRecentBalls(allBalls.slice(-12));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load match");
    } finally {
      setIsLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Real-time WebSocket updates for ball events and prediction scoring.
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
        if (data.type === "ball" || data.type === "prediction_scored") {
          void loadData();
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/matches"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Matches
        </Link>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
              wsConnected
                ? "border-turf-500/30 bg-turf-500/10 text-turf-400"
                : "border-slate-800 bg-pitch-900 text-slate-400"
            }`}
          >
            <Wifi className="h-3 w-3" />
            {wsConnected ? "Live WS" : "Offline"}
          </span>

          <button
            type="button"
            onClick={() => {
              void loadData();
              setRefreshKey((k) => k + 1);
            }}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700/80 bg-pitch-900 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-pitch-800 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {isLoading && (
        <div className="py-12 text-center">
          <Loader2 className="mx-auto mb-3 h-8 w-8 animate-spin text-turf-400" />
          <p className="text-sm text-slate-400">Loading match details…</p>
        </div>
      )}

      {error && !isLoading && (
        <div className="rounded-2xl border border-slate-800 bg-pitch-900/70 p-6 text-center">
          <AlertCircle className="mx-auto mb-3 h-6 w-6 text-amber-400" />
          <p className="font-medium text-white">Failed to load match</p>
          <p className="mt-1 text-sm text-slate-400">{error}</p>
        </div>
      )}

      {match && !isLoading && !error && (
        <>
          <section className="rounded-2xl border border-slate-800 bg-pitch-900/80 p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-white">{match.title}</h1>
                <p className="mt-1 text-sm text-slate-300">
                  {match.teamA} vs {match.teamB}
                </p>
              </div>
              <span className="rounded-full bg-turf-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-turf-400 ring-1 ring-turf-500/30">
                {match.status}
              </span>
            </div>

            {match.venue && (
              <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-400">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                {match.venue}
              </p>
            )}
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-bold tracking-tight text-white">Scorecard Summary</h2>
            {scorecard && scorecard.innings.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {scorecard.innings.map((inn) => {
                  const overs = `${inn.legalOvers}.${inn.legalBalls % 6}`;
                  return (
                    <div
                      key={inn.innings}
                      className="rounded-xl border border-slate-800 bg-pitch-900/70 p-5"
                    >
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Innings {inn.innings}
                      </p>
                      <p className="mt-2 text-3xl font-extrabold tabular-nums text-white">
                        {inn.totalRuns}/{inn.totalWickets}
                      </p>
                      <div className="mt-2 flex items-center gap-4 text-xs text-slate-400">
                        <span>Overs: {overs}</span>
                        <span>Run Rate: {inn.runRate.toFixed(2)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-xl border border-slate-800 bg-pitch-900/50 p-5 text-sm text-slate-400">
                No ball-by-ball scorecard data recorded for this match yet.
              </p>
            )}

            {recentBalls.length > 0 && (
              <div className="rounded-xl border border-slate-800 bg-pitch-900/60 p-4">
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Recent Deliveries
                </p>
                <div className="flex flex-wrap gap-2">
                  {recentBalls.map((ball) => {
                    const badge = formatBallBadge(ball);
                    return (
                      <span
                        key={ball.id}
                        title={`Over ${ball.overNumber}.${ball.ballNumber} — ${ball.runs} run(s)`}
                        className={`inline-flex h-8 min-w-8 items-center justify-center rounded-full border px-2 text-xs font-bold tabular-nums ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <AiAssistantPanel matchId={match.id} authToken={authToken} />
            <ChatPanel matchId={match.id} authToken={authToken} refreshKey={refreshKey} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <PredictionPanel
              matchId={match.id}
              authToken={authToken}
              refreshKey={refreshKey}
              onSubmitted={() => setRefreshKey((k) => k + 1)}
            />
            <LeaderboardPanel
              matchId={match.id}
              currentUserId={currentUserId}
              refreshKey={refreshKey}
            />
          </div>
        </>
      )}
    </div>
  );
}
