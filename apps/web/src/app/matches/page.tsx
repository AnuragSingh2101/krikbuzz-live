"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Loader2, MapPin, RefreshCw, AlertCircle } from "lucide-react";
import { env } from "@/lib/env";

interface ApiMatch {
  id: string;
  title: string;
  teamA: string;
  teamB: string;
  status: string;
  venue: string | null;
  currentInnings: string | null;
}

interface MatchesResponse {
  matches: ApiMatch[];
  nextCursor: string | null;
}

export default function MatchesPage() {
  const [matches, setMatches] = useState<ApiMatch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMatches = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`${env.NEXT_PUBLIC_API_URL}/api/matches`);
      if (!res.ok) {
        throw new Error(`${res.status} ${res.statusText}`);
      }
      const data = (await res.json()) as MatchesResponse;
      setMatches(Array.isArray(data.matches) ? data.matches : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load matches");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMatches();
  }, [loadMatches]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Matches</h1>
          <p className="mt-1 text-sm text-slate-400">
            {isLoading
              ? "Loading matches…"
              : matches.length === 1
                ? "1 match available"
                : `${matches.length} matches available`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadMatches()}
          disabled={isLoading}
          aria-label="Refresh matches"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700/80 bg-pitch-900 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-pitch-800 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error && !isLoading && (
        <div className="rounded-2xl border border-slate-800 bg-pitch-900/70 p-6 text-center">
          <AlertCircle className="mx-auto mb-3 h-6 w-6 text-amber-400" />
          <p className="font-medium text-white">Failed to load matches</p>
          <p className="mt-1 text-sm text-slate-400">{error}</p>
        </div>
      )}

      {isLoading && (
        <div className="py-12 text-center">
          <Loader2 className="mx-auto mb-3 h-8 w-8 animate-spin text-turf-400" />
          <p className="text-sm text-slate-400">Loading matches…</p>
        </div>
      )}

      {!isLoading && !error && matches.length === 0 && (
        <div className="rounded-2xl border border-slate-800 bg-pitch-900/50 p-10 text-center">
          <p className="font-medium text-slate-300">No matches available</p>
          <p className="mt-1 text-sm text-slate-500">Check back later for live match updates.</p>
        </div>
      )}

      {!isLoading && !error && matches.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {matches.map((match) => {
            const normalizedStatus = match.status.toUpperCase();
            const badgeClass =
              normalizedStatus === "LIVE"
                ? "bg-red-500/15 text-red-400 ring-1 ring-red-500/30"
                : normalizedStatus === "SCHEDULED" || normalizedStatus === "UPCOMING"
                  ? "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30"
                  : "bg-slate-800 text-slate-300 ring-1 ring-slate-700";

            return (
              <Link
                key={match.id}
                href={`/matches/${match.id}`}
                className="flex flex-col justify-between rounded-2xl border border-slate-800/80 bg-pitch-900/80 p-5 transition-colors hover:border-turf-500/50 hover:bg-pitch-900"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-semibold text-white">{match.title}</h2>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${badgeClass}`}
                    >
                      {match.status}
                    </span>
                  </div>

                  <div className="mt-4 space-y-2 text-sm">
                    <p className="font-medium text-slate-200">{match.teamA}</p>
                    <p className="text-xs text-slate-500">vs</p>
                    <p className="font-medium text-slate-200">{match.teamB}</p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-800/70 pt-3 text-xs">
                  <span className="flex items-center gap-1.5 text-slate-400">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    {match.venue ?? "TBD"}
                  </span>
                  <span className="font-semibold text-turf-400">Open Match →</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
