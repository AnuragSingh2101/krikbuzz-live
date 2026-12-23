"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AlertCircle, ArrowLeft, Loader2, MapPin, RefreshCw } from "lucide-react";
import { LeaderboardPanel } from "@/components/LeaderboardPanel";
import { PredictionPanel } from "@/components/PredictionPanel";
import { ChatPanel } from "@/components/ChatPanel";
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

export default function MatchDetailPage() {
  const params = useParams<{ id: string }>();
  const matchId = params.id;

  const [match, setMatch] = useState<MatchDetail | null>(null);
  const [scorecard, setScorecard] = useState<ScorecardResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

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

      const scRes = await fetch(`${env.NEXT_PUBLIC_API_URL}/api/matches/${matchId}/scorecard`);
      if (scRes.ok) {
        const scData = (await scRes.json()) as ScorecardResponse;
        setScorecard(scData);
      } else {
        setScorecard(null);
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
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <PredictionPanel
              matchId={match.id}
              refreshKey={refreshKey}
              onSubmitted={() => setRefreshKey((k) => k + 1)}
            />
            <LeaderboardPanel matchId={match.id} refreshKey={refreshKey} />
            <ChatPanel matchId={match.id} />
          </div>
        </>
      )}
    </div>
  );
}
