"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Lock } from "lucide-react";
import { env } from "@/lib/env";

type PredictionBucket = "0-5" | "6-10" | "11+";

const BUCKETS: PredictionBucket[] = ["0-5", "6-10", "11+"];

interface PredictionHistoryItem {
  id: string;
  innings: number;
  over: number;
  bucket: string;
  actualRuns: number | null;
  actualBucket: string | null;
  points: number;
  scored: boolean;
  scoredAt: string | null;
  createdAt: string;
}

interface PredictionPanelProps {
  matchId: string;
  authToken?: string;
  refreshKey?: number;
  onSubmitted?: () => void;
}

export function PredictionPanel({
  matchId,
  authToken,
  refreshKey = 0,
  onSubmitted,
}: PredictionPanelProps) {
  const [innings, setInnings] = useState(1);
  const [over, setOver] = useState(1);
  const [bucket, setBucket] = useState<PredictionBucket>("6-10");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [history, setHistory] = useState<PredictionHistoryItem[]>([]);
  const [status, setStatus] = useState<{
    type: "idle" | "success" | "error";
    message: string;
  }>({ type: "idle", message: "" });

  const loadHistory = useCallback(async () => {
    if (!authToken) {
      setHistory([]);
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetch(`${env.NEXT_PUBLIC_API_URL}/api/matches/${matchId}/predictions/me`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { predictions?: PredictionHistoryItem[] };
      setHistory(Array.isArray(data.predictions) ? data.predictions : []);
    } finally {
      setIsLoading(false);
    }
  }, [authToken, matchId]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory, refreshKey]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      setStatus({ type: "error", message: "Sign in to submit a prediction." });
      return;
    }

    setIsSubmitting(true);
    setStatus({ type: "idle", message: "" });
    try {
      const res = await fetch(`${env.NEXT_PUBLIC_API_URL}/api/matches/${matchId}/predictions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ innings, over, bucket }),
      });

      const body = (await res.json()) as { error?: string };
      if (!res.ok) {
        setStatus({
          type: "error",
          message: body.error ?? "Failed to submit prediction",
        });
        return;
      }

      setStatus({
        type: "success",
        message: `Prediction locked in: Innings ${innings}, Over ${over} → ${bucket}`,
      });
      await loadHistory();
      onSubmitted?.();
    } catch {
      setStatus({ type: "error", message: "Network error submitting prediction." });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-800 bg-pitch-900/80 p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-bold text-white">Over Predictions</h2>
        <span className="inline-flex items-center gap-1 text-xs text-slate-400">
          <Lock className="h-3.5 w-3.5" />
          Locks when over starts
        </span>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs font-medium text-slate-300">
            Innings
            <input
              type="number"
              min={1}
              max={4}
              value={innings}
              onChange={(e) => setInnings(Number(e.target.value) || 1)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-pitch-950 px-3 py-2 text-sm text-white"
              required
            />
          </label>
          <label className="block text-xs font-medium text-slate-300">
            Over
            <input
              type="number"
              min={1}
              max={50}
              value={over}
              onChange={(e) => setOver(Number(e.target.value) || 1)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-pitch-950 px-3 py-2 text-sm text-white"
              required
            />
          </label>
        </div>

        <div>
          <p className="mb-2 text-xs font-medium text-slate-300">Runs in this over</p>
          <div className="grid grid-cols-3 gap-2">
            {BUCKETS.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBucket(b)}
                className={`rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
                  bucket === b
                    ? "border-turf-500 bg-turf-500/20 text-turf-400"
                    : "border-slate-700 bg-pitch-950 text-slate-300 hover:border-slate-600"
                }`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting || !authToken}
          className="w-full rounded-lg bg-turf-500 px-4 py-2.5 text-sm font-semibold text-pitch-950 transition-colors hover:bg-turf-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting
            ? "Submitting…"
            : authToken
              ? "Submit Prediction"
              : "Sign in to Predict"}
        </button>

        {status.type !== "idle" && (
          <div
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
              status.type === "success"
                ? "border-turf-500/30 bg-turf-500/10 text-turf-400"
                : "border-amber-500/30 bg-amber-500/10 text-amber-300"
            }`}
          >
            {status.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            {status.message}
          </div>
        )}
      </form>

      {authToken && (
        <div className="mt-6 border-t border-slate-800/80 pt-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Your Prediction History
          </h3>
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-4 text-xs text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-turf-400" />
              Loading history…
            </div>
          ) : history.length === 0 ? (
            <p className="text-xs text-slate-500">No predictions submitted for this match yet.</p>
          ) : (
            <div className="space-y-2">
              {history.map((pred) => (
                <div
                  key={pred.id}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-pitch-950/60 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-medium text-slate-200">
                      Inn {pred.innings} · Over {pred.over} → {pred.bucket}
                    </p>
                    <p className="text-slate-400">
                      {pred.scored
                        ? `Actual: ${pred.actualRuns ?? 0} runs (${pred.actualBucket ?? "-"})`
                        : "Pending result"}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 font-semibold ${
                      pred.scored
                        ? "bg-turf-500/15 text-turf-400"
                        : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {pred.scored ? `${pred.points} pts` : "Pending"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
