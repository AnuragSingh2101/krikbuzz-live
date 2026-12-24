"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Loader2, MapPin, RefreshCw } from "lucide-react";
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

type StatusFilter = "ALL" | "LIVE" | "UPCOMING" | "COMPLETED";

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0] ?? "")
    .join("")
    .slice(0, 3)
    .toUpperCase();
}

export default function MatchesPage() {
  const [matches, setMatches] = useState<ApiMatch[]>([]);
  const [filter, setFilter] = useState<StatusFilter>("ALL");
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

  const filteredMatches = matches.filter((m) => {
    if (filter === "ALL") return true;
    const status = m.status.toUpperCase();
    if (filter === "LIVE") return status === "LIVE";
    if (filter === "UPCOMING") return status === "SCHEDULED" || status === "UPCOMING";
    return status === "COMPLETED";
  });

  const tabs: Array<{ key: StatusFilter; label: string }> = [
    { key: "ALL", label: "All" },
    { key: "LIVE", label: "Live" },
    { key: "UPCOMING", label: "Upcoming" },
    { key: "COMPLETED", label: "Completed" },
  ];

  return (
    <div className="mx-auto max-w-[1200px] space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-extrabold tracking-tight text-text-primary sm:text-[36px]">
            Matches
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {isLoading
              ? "Loading fixtures…"
              : `${filteredMatches.length} ${filteredMatches.length === 1 ? "match" : "matches"} shown`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadMatches()}
          disabled={isLoading}
          aria-label="Refresh matches"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] border border-border-control px-3.5 text-xs font-medium text-text-primary transition-colors duration-[160ms] hover:bg-bg-elevated disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Underlined filter tabs */}
      <div className="flex gap-6 border-b border-border-subtle">
        {tabs.map((tab) => {
          const active = filter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`min-h-[44px] border-b-2 px-1 text-sm font-medium transition-colors duration-[160ms] ${
                active
                  ? "border-accent text-text-primary"
                  : "border-transparent text-text-secondary hover:text-text-primary"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {error && !isLoading && (
        <div className="rounded-[10px] border border-border-strong bg-bg-secondary p-6 text-center">
          <AlertCircle className="mx-auto mb-2 h-6 w-6 text-warning" />
          <p className="text-sm font-medium text-text-primary">Failed to load matches</p>
          <p className="mt-1 text-xs text-text-secondary">{error}</p>
        </div>
      )}

      {isLoading && (
        <div className="py-12 text-center">
          <Loader2 className="mx-auto mb-3 h-7 w-7 animate-spin text-accent" />
          <p className="text-sm text-text-secondary">Loading matches…</p>
        </div>
      )}

      {!isLoading && !error && filteredMatches.length === 0 && (
        <div className="rounded-[10px] border border-border-subtle bg-bg-secondary p-10 text-center">
          <p className="text-sm font-medium text-text-secondary">No matches in this category.</p>
        </div>
      )}

      {!isLoading && !error && filteredMatches.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredMatches.map((match) => {
            const isLive = match.status.toUpperCase() === "LIVE";
            return (
              <Link
                key={match.id}
                href={`/matches/${match.id}`}
                className={`flex flex-col justify-between overflow-hidden rounded-[10px] border border-border-strong bg-bg-secondary p-5 transition-colors duration-[160ms] hover:bg-bg-elevated ${
                  isLive ? "border-l-[3px] border-l-live" : ""
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-text-secondary">{match.title}</span>
                    {isLive ? (
                      <span className="inline-flex shrink-0 items-center gap-1.5 font-semibold uppercase tracking-wider text-live">
                        <span className="live-dot h-2 w-2 rounded-full bg-live" />
                        Live
                      </span>
                    ) : (
                      <span className="shrink-0 uppercase tracking-wider text-text-muted">
                        {match.status}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 divide-y divide-border-subtle">
                    <div className="flex items-center gap-3 py-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border-strong bg-bg-tertiary text-xs font-bold text-text-secondary">
                        {getInitials(match.teamA)}
                      </span>
                      <span className="text-sm font-semibold text-text-primary">{match.teamA}</span>
                    </div>
                    <div className="flex items-center gap-3 py-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border-strong bg-bg-tertiary text-xs font-bold text-text-secondary">
                        {getInitials(match.teamB)}
                      </span>
                      <span className="text-sm font-semibold text-text-primary">{match.teamB}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-border-subtle pt-3 text-xs">
                  <span className="flex min-w-0 items-center gap-1.5 truncate text-text-muted">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{match.venue ?? "Venue TBD"}</span>
                  </span>
                  <span className="shrink-0 font-semibold text-accent">Open →</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
