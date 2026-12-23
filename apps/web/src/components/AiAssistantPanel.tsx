"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";
import { AlertCircle, Loader2, Radio, Send, Sparkles } from "lucide-react";
import { env } from "@/lib/env";

interface CommentaryItem {
  id: string;
  ballSeq: number;
  text: string;
  createdAt: string;
}

interface AiAssistantPanelProps {
  matchId: string;
  authToken?: string;
}

export function AiAssistantPanel({ matchId, authToken }: AiAssistantPanelProps) {
  const [tab, setTab] = useState<"commentary" | "ask" | "summary">("commentary");

  const [commentaries, setCommentaries] = useState<CommentaryItem[]>([]);
  const [isLoadingComm, setIsLoadingComm] = useState(true);

  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [isAsking, setIsAsking] = useState(false);

  const [summary, setSummary] = useState<string | null>(null);
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const loadCommentary = useCallback(async () => {
    setIsLoadingComm(true);
    try {
      const res = await fetch(`${env.NEXT_PUBLIC_API_URL}/api/matches/${matchId}/commentary`);
      if (!res.ok) return;
      const data = (await res.json()) as { commentaries?: CommentaryItem[] };
      setCommentaries(Array.isArray(data.commentaries) ? data.commentaries : []);
    } finally {
      setIsLoadingComm(false);
    }
  }, [matchId]);

  const loadSummary = useCallback(async () => {
    setIsLoadingSummary(true);
    setError(null);
    try {
      const res = await fetch(`${env.NEXT_PUBLIC_API_URL}/api/matches/${matchId}/summary?innings=1`);
      if (!res.ok) {
        setError("Failed to load innings summary");
        return;
      }
      const data = (await res.json()) as { summary?: string };
      setSummary(data.summary ?? "No summary available yet.");
    } catch {
      setError("Network error loading summary.");
    } finally {
      setIsLoadingSummary(false);
    }
  }, [matchId]);

  useEffect(() => {
    void loadCommentary();
  }, [loadCommentary]);

  useEffect(() => {
    if (tab === "summary" && !summary) {
      void loadSummary();
    }
  }, [tab, summary, loadSummary]);

  const handleAsk = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed) return;
    if (!authToken) {
      setError("Sign in to ask the AI match assistant.");
      return;
    }

    setIsAsking(true);
    setError(null);
    try {
      const res = await fetch(`${env.NEXT_PUBLIC_API_URL}/api/matches/${matchId}/ask`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ question: trimmed }),
      });
      const data = (await res.json()) as { answer?: string; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Failed to get answer");
        return;
      }
      setAnswer(data.answer ?? "No answer returned.");
    } catch {
      setError("Network error contacting AI assistant.");
    } finally {
      setIsAsking(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-800 bg-pitch-900/80 p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold text-white">
          <Sparkles className="h-5 w-5 text-turf-400" />
          AI Match Assistant
        </h2>

        <div className="flex gap-1 rounded-lg bg-pitch-950 p-1 text-xs">
          <button
            type="button"
            onClick={() => {
              setTab("commentary");
              setError(null);
            }}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
              tab === "commentary"
                ? "bg-turf-500 text-pitch-950"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Commentary
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("ask");
              setError(null);
            }}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
              tab === "ask" ? "bg-turf-500 text-pitch-950" : "text-slate-400 hover:text-white"
            }`}
          >
            Ask Match
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("summary");
              setError(null);
            }}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
              tab === "summary" ? "bg-turf-500 text-pitch-950" : "text-slate-400 hover:text-white"
            }`}
          >
            Summary
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-3 flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {tab === "commentary" && (
        <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {isLoadingComm ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-turf-400" />
              Loading commentary…
            </div>
          ) : commentaries.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              <Radio className="mx-auto mb-2 h-5 w-5 text-slate-600" />
              No ball-by-ball commentary recorded yet.
            </p>
          ) : (
            commentaries.map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-slate-800/80 bg-pitch-950/60 px-3 py-2.5 text-sm text-slate-200"
              >
                {item.text}
              </div>
            ))
          )}
        </div>
      )}

      {tab === "ask" && (
        <div className="space-y-4">
          <form onSubmit={(e) => void handleAsk(e)} className="flex gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={authToken ? "Ask about score, wickets, run rate…" : "Sign in to ask"}
              disabled={!authToken || isAsking}
              className="flex-1 rounded-lg border border-slate-700 bg-pitch-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!authToken || isAsking || !question.trim()}
              className="inline-flex items-center justify-center rounded-lg bg-turf-500 px-3 py-2 text-sm font-semibold text-pitch-950 transition-colors hover:bg-turf-400 disabled:opacity-50"
            >
              {isAsking ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          </form>

          {answer && (
            <div className="rounded-xl border border-turf-500/25 bg-turf-500/10 p-4 text-sm text-slate-100">
              {answer}
            </div>
          )}
        </div>
      )}

      {tab === "summary" && (
        <div>
          {isLoadingSummary ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-turf-400" />
              Generating summary…
            </div>
          ) : (
            <div className="space-y-3">
              <p className="rounded-xl border border-slate-800 bg-pitch-950/60 p-4 text-sm leading-relaxed text-slate-200">
                {summary ?? "No summary available yet."}
              </p>
              <button
                type="button"
                onClick={() => void loadSummary()}
                className="text-xs font-medium text-turf-400 hover:text-turf-300"
              >
                Refresh Summary
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
