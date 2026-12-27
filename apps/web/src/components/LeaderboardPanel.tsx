"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Loader2, Trophy } from "lucide-react";
import { env } from "@/lib/env";

interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  points: number;
  predictions: number;
  correctPredictions: number;
}

interface LeaderboardResponse {
  leaderboard: LeaderboardEntry[];
  page: number;
  limit: number;
  total: number;
}

interface LeaderboardPanelProps {
  matchId: string;
  currentUserId?: string;
  refreshKey?: number;
}

export function LeaderboardPanel({
  matchId,
  currentUserId,
  refreshKey = 0,
}: LeaderboardPanelProps) {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);

  const loadLeaderboard = useCallback(async () => {
    setIsLoading(true);
    setIsError(false);
    try {
      const res = await fetch(
        `${env.NEXT_PUBLIC_API_URL}/api/matches/${matchId}/leaderboard?page=1&limit=20`
      );
      if (!res.ok) {
        throw new Error(`${res.status} ${res.statusText}`);
      }
      const data = (await res.json()) as LeaderboardResponse;
      setLeaderboard(Array.isArray(data.leaderboard) ? data.leaderboard : []);
      setTotal(data.total ?? 0);
    } catch {
      setIsError(true);
    } finally {
      setIsLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard, refreshKey]);

  return (
    <section className="rounded-[10px] border border-border-strong bg-bg-secondary p-5">
      <div className="mb-3 flex items-center justify-between border-b border-border-subtle pb-3">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-text-primary">
          <Trophy className="h-4 w-4 text-accent" />
          Leaderboard
        </h2>
        <span className="text-xs font-medium text-text-muted">
          {total} {total === 1 ? "player" : "players"}
        </span>
      </div>

      {isLoading && leaderboard.length === 0 ? (
        <div className="flex h-24 items-center justify-center gap-2 text-sm text-text-secondary">
          <Loader2 className="h-4 w-4 animate-spin text-accent" />
          Loading…
        </div>
      ) : isError ? (
        <div className="py-6 text-center text-xs text-text-secondary">
          <AlertCircle className="mx-auto mb-2 h-5 w-5 text-warning" aria-hidden="true" />
          <p>Failed to load leaderboard</p>
          <button
            type="button"
            onClick={() => void loadLeaderboard()}
            className="mt-3 inline-flex min-h-[36px] items-center rounded-[6px] border border-border-control px-3 text-xs font-medium text-text-primary transition-colors hover:bg-bg-elevated"
          >
            Retry
          </button>
        </div>
      ) : leaderboard.length === 0 ? (
        <p className="py-6 text-center text-xs text-text-muted">
          No predictions yet — be the first to predict an over.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <caption className="sr-only">Match prediction leaderboard</caption>
            <thead>
              <tr className="border-b border-border-subtle text-xs font-medium uppercase tracking-wider text-text-muted">
                <th scope="col" className="py-2 pr-2">#</th>
                <th scope="col" className="py-2 pr-2">Fan</th>
                <th scope="col" className="py-2 pr-2 text-right">Pred</th>
                <th scope="col" className="py-2 text-right">Pts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {leaderboard.map((entry) => {
                const isCurrentUser =
                  currentUserId !== undefined && entry.userId === currentUserId;
                return (
                  <tr
                    key={entry.userId}
                    className={isCurrentUser ? "bg-accent/10 text-text-primary" : "text-text-primary"}
                  >
                    <td className="py-2.5 pr-2 font-mono text-xs tabular-nums text-text-muted">
                      {entry.rank}
                    </td>
                    <td className="max-w-[140px] truncate py-2.5 pr-2 font-medium">
                      {entry.name}
                      {isCurrentUser && (
                        <span className="ml-1.5 text-xs text-accent">(You)</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-2 text-right font-mono text-xs tabular-nums text-text-secondary">
                      {entry.predictions}/{entry.correctPredictions}
                    </td>
                    <td className="py-2.5 text-right font-mono font-bold tabular-nums text-accent">
                      {entry.points}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
