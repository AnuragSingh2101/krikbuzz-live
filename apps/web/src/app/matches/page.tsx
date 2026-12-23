import useSWR from "swr";
import type { MatchSummary } from "@krikbuzz/shared";
import { Loader2, RefreshCw, X } from "lucide-react";

import { env } from "@/lib/env";

type UseMatchesResult = {
  data: MatchSummary[];
  isLoading: boolean;
  isError: boolean;
  error: Error;
  mutate: any;
};

function useMatches(): UseMatchesResult {
  const { data, error, isLoading } = useSWR<MatchSummary[]>(
    `${env.NEXT_PUBLIC_API_URL}/api/matches`,
    fetcher,
    {
      revalidateOnFocus: false,
      shouldRetryOnError: true,
      fallbackData: [],
    }
  );

  return {
    data: data || [],
    isLoading,
    isError: !!error,
    error: error || new Error("Failed to fetch matches"),
    mutate: (arg?: any) => (error as any) ? Promise.reject(error) : null,
  };
}

interface MatchCardProps {
  match: MatchSummary;
  onSelect: (id: string) => void;
}

function MatchCard({ match, onSelect }: MatchCardProps) {
  const statusClass =
    match.status === "LIVE"
      ? "bg-red-500/20 text-red-400"
      : match.status === "UPCOMING"
        ? "bg-amber-500/20 text-amber-300"
        : "bg-slate-950/50 text-slate-300";

  const statusText =
    match.status === "LIVE"
      ? "LIVE"
      : match.status === "UPCOMING"
        ? "Upcoming"
        : match.status === "COMPLETED"
          ? "Completed"
          : "Innings Break";

  return (
    <article
      key={match.id}
      className="rounded-2xl border border-slate-800/50 bg-pitch-900/80 backdrop-blur-sm hover:border-slate-700/50 transition-all duration-300 cursor-pointer group"
      onClick={() => onSelect(match.id)}
    >
      <div className="px-5 py-4 flex items-start justify-between">
        <div className="flex-1 flex flex-col gap-2">
          <p className="text-sm font-medium text-slate-400 truncate">
            {match.series}
          </p>
          <h3 className="font-semibold text-white truncate">
            {match.title}
          </h3>
        </div>

        <span
          className={
            `inline-flex items-center gap-2 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${statusClass}`
          }
        >
          {statusText}
        </span>
      </div>

      <div className="px-5 py-3 flex flex-col gap-1">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30">
            {match.homeTeam.code}
          </div>
          <div>
            <p className="font-medium text-white line-clamp-1">{match.homeTeam.name}</p>
            <p className="text-[10px] text-slate-400">1st Innings</p>
          </div>
        </div>

        <div className="mt-1 border-t border-slate-800/50">
          <div className="flex items-center justify-between">
            <p className="text-lg font-bold text-slate-200">
              {match.homeTeam.runs}/{match.homeTeam.wickets}
            </p>
            <p className="text-xs text-slate-400">{match.homeTeam.overs} ov</p>
          </div>
        </div>

        <div className="mt-2 flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30">
            {match.awayTeam.code}
          </div>
          <div>
            <p className="font-medium text-white line-clamp-1">{match.awayTeam.name}</p>
            <p className="text-[10px] text-slate-400">2nd Innings</p>
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between">
          <p className="text-sm font-medium text-turf-400">{match.statusText}</p>
          <p className="text-[10px] text-slate-400">
            <svg
              className="h-3.5 w-3.5 shrink-0"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12 3v11M18 9l-6 6-6-6M6 9l6 6 6-6" />
            </svg>
            {match.venue}
          </p>
        </div>
      </div>
    </article>
  );
}

export default function MatchesPage() {
  const {
    data: matches,
    isLoading,
    isError,
    error,
    mutate,
  } = useMatches();

  return (
    <>
      <div className="min-h-screen bg-pitch-950">
        <header className="border-b border-slate-800/80 bg-pitch-950/90 pb-4">
          <div className="mx-auto max-w-7xl px-4 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                {isLoading ? "Loading matches…" : "Matches"}
              </h1>
              <p className="text-sm text-slate-400">
                {matches.length > 0 ? `${matches.length} match{${matches.length > 1 ? "s" : ""}} available` : "No matches found"}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={mutate}
                className="rounded-md border border-slate-700/50 px-3 py-1.5 text-[10px] font-medium text-slate-300 hover:bg-slate-950 transition-colors"
                aria-label="Refresh matches"
                disabled={isLoading}
                title="Refresh">
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        {isError && !isLoading && (
          <div className="p-6 bg-slate-950/50 rounded-2xl border border-slate-800/50 text-center">
            <X className="mx-auto mb-3 h-6 w-6 text-slate-400" />
            <p className="text-slate-400">Failed to load matches</p>
            <p className="mt-2 text-sm text-slate-500">{error.message}</p>
          </div>
        )}

        {isLoading && !matches.length && (
          <div className="p-8 text-center">
            <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-turf-400" />
            <p className="mt-2 text-slate-400">Loading matches...</p>
          </div>
        )}

        <main className="mx-auto max-w-7xl px-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {matches.map((match) => (
            <MatchCard
              key={match.id}
              match={match}
              onSelect={(id) => window.location.href = `/matches/${id}`}
            />
          ))}
        </main>

        {!isLoading && !isError && matches.length === 0 && (
          <div className="min-h-[300px] p-8 text-center">
            <Loader2 className="mx-auto mb-4 h-12 w-12 text-slate-500" />
            <p className="text-slate-400">No matches available</p>
            <p className="mt-2 text-sm text-slate-400">
              Check back later for live match updates
            </p>
          </div>
        )}
      </div>
    </>
  );
}

const fetcher = (url: string) => fetch(url).then((res) => {
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
});