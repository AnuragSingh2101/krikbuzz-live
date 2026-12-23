"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Loader2, Trophy, Users } from "lucide-react";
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
    <section className="rounded-2xl border border-slate-800 bg-pitch-900/80 p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-bold text-white">
          <Trophy className="h-5 w-5 text-amber-400" />
          Leaderboard
        </h2>
        <span className="text-xs text-slate-400">
          {total} {total === 1 ? "player" : "players"}
        </span>
      </div>

      {isLoading ? (
        <div className="flex h-24 items-center justify-center gap-2 text-sm text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin text-turf-400" />
          Loading leaderboard…
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-slate-800 bg-pitch-950/60 p-4 text-center text-sm text-slate-400">
          <AlertCircle className="mx-auto mb-2 h-5 w-5 text-amber-400" />
          Failed to load leaderboard
        </div>
      ) : leaderboard.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-pitch-950/40 p-6 text-center text-sm text-slate-400">
          <Users className="mx-auto mb-2 h-6 w-6 text-slate-500" />
          No predictions yet — be the first to predict an over!
        </div>
      ) : (
        <div className="space-y-2.5">
          {leaderboard.map((entry) => {
            const isCurrentUser = currentUserId !== undefined && entry.userId === currentUserId;
            return (
              <div
                key={entry.userId}
                className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                  isCurrentUser
                    ? "border-turf-500/40 bg-turf-500/10"
                    : "border-slate-800/80 bg-pitch-950/50"
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-800 text-xs font-bold text-slate-200">
                    {entry.rank}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">
                      {entry.name}
                      {isCurrentUser && (
                        <span className="ml-2 text-xs font-normal text-turf-400">(You)</span>
                      )}
                    </p>
                    <p className="text-xs text-slate-400">
                      {entry.predictions} preds · {entry.correctPredictions} exact
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-sm font-bold tabular-nums text-turf-400">
                  {entry.points} pts
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
