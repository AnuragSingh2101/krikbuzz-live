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
        message: `Locked: Inn ${innings}, Ov ${over} → ${bucket}`,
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
    <section className="rounded-[10px] border border-border-strong bg-bg-secondary p-5">
      <div className="mb-4 flex items-center justify-between border-b border-border-subtle pb-3">
        <h2 className="font-display text-lg font-bold text-text-primary">Over Predictions</h2>
        <span className="inline-flex items-center gap-1 text-xs text-text-muted">
          <Lock className="h-3.5 w-3.5" />
          Locks on ball 1
        </span>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs font-medium text-text-secondary">
            Innings
            <input
              type="number"
              min={1}
              max={4}
              value={innings}
              onChange={(e) => setInnings(Number(e.target.value) || 1)}
              className="mt-1 min-h-[44px] w-full rounded-[6px] border border-border-control bg-bg-primary px-3 font-mono text-sm tabular-nums text-text-primary"
              required
            />
          </label>
          <label className="block text-xs font-medium text-text-secondary">
            Over
            <input
              type="number"
              min={1}
              max={50}
              value={over}
              onChange={(e) => setOver(Number(e.target.value) || 1)}
              className="mt-1 min-h-[44px] w-full rounded-[6px] border border-border-control bg-bg-primary px-3 font-mono text-sm tabular-nums text-text-primary"
              required
            />
          </label>
        </div>

        <div>
          <p className="mb-2 text-xs font-medium text-text-secondary">Runs in over</p>
          <div className="grid grid-cols-3 gap-2">
            {BUCKETS.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBucket(b)}
                className={`min-h-[44px] rounded-[6px] border font-mono text-sm font-bold tabular-nums transition-colors duration-[160ms] ${
                  bucket === b
                    ? "border-accent bg-accent text-bg-primary"
                    : "border-border-control bg-bg-primary text-text-primary hover:bg-bg-elevated"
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
          className="min-h-[44px] w-full rounded-[6px] bg-accent px-4 text-sm font-semibold text-bg-primary transition-colors duration-[160ms] hover:bg-accent-pressed disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting ? "Submitting…" : authToken ? "Submit Prediction" : "Sign in to Predict"}
        </button>

        {status.type !== "idle" && (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-[6px] border px-3 py-2 text-xs ${
              status.type === "success"
                ? "border-success/40 bg-success/10 text-success"
                : "border-warning/40 bg-warning/10 text-warning"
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
        <div className="mt-5 border-t border-border-subtle pt-4">
          <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">
            Your History
          </h3>
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-3 text-xs text-text-secondary">
              <Loader2 className="h-4 w-4 animate-spin text-accent" />
              Loading…
            </div>
          ) : history.length === 0 ? (
            <p className="text-xs text-text-muted">No predictions for this match yet.</p>
          ) : (
            <div className="divide-y divide-border-subtle">
              {history.map((pred) => (
                <div
                  key={pred.id}
                  className="flex items-center justify-between py-2.5 text-xs"
                >
                  <div>
                    <p className="font-medium text-text-primary">
                      Inn {pred.innings} · Ov {pred.over} →{" "}
                      <span className="font-mono">{pred.bucket}</span>
                    </p>
                    <p className="text-text-muted">
                      {pred.scored
                        ? `Actual: ${pred.actualRuns ?? 0} (${pred.actualBucket ?? "-"})`
                        : "Pending"}
                    </p>
                  </div>
                  <span
                    className={`rounded-[6px] px-2 py-0.5 font-mono font-bold tabular-nums ${
                      pred.scored && pred.points === 10
                        ? "bg-success/15 text-success"
                        : pred.scored && pred.points === 0
                          ? "bg-live/15 text-live"
                          : "bg-bg-elevated text-text-secondary"
                    }`}
                  >
                    {pred.scored ? `${pred.points} pts` : "Locked"}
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
