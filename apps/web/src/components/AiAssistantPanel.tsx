"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";
import { AlertCircle, Loader2, Mic, MicOff, Radio, Send, Sparkles } from "lucide-react";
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

const SUGGESTED_QUESTIONS = [
  "What is the current score?",
  "How many wickets have fallen?",
  "What happened in the last delivery?",
];

export function AiAssistantPanel({ matchId, authToken }: AiAssistantPanelProps) {
  const [tab, setTab] = useState<"commentary" | "ask" | "summary">("commentary");

  const [commentaries, setCommentaries] = useState<CommentaryItem[]>([]);
  const [isLoadingComm, setIsLoadingComm] = useState(true);

  const [question, setQuestion] = useState("");
  const [lastAsked, setLastAsked] = useState<string | null>(null);
  const [answer, setAnswer] = useState<string | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const [isListening, setIsListening] = useState(false);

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

  const submitQuestion = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    if (!authToken) {
      setError("Sign in to ask the AI match assistant.");
      return;
    }

    setIsAsking(true);
    setError(null);
    setLastAsked(trimmed);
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

  const handleAsk = async (e: FormEvent) => {
    e.preventDefault();
    await submitQuestion(question);
  };

  const handleVoiceAsk = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };
    const SpeechRec = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError("Voice input is not supported in this browser.");
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    setIsListening(true);
    setError(null);

    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setQuestion(transcript);
        void submitQuestion(transcript);
      }
    };
    recognition.onerror = () => {
      setError("Voice recognition failed. Please try again.");
      setIsListening(false);
    };
    recognition.onend = () => {
      setIsListening(false);
    };
    recognition.start();
  };

  return (
    <section className="flex h-[420px] flex-col rounded-[10px] border border-border-strong bg-bg-secondary p-5">
      <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-text-primary">
          <Sparkles className="h-4 w-4 text-accent" />
          AI Assistant
        </h2>

        <div className="flex gap-4 text-xs">
          {(
            [
              ["commentary", "Commentary"],
              ["ask", "Ask"],
              ["summary", "Summary"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTab(key);
                setError(null);
              }}
              className={`min-h-[32px] border-b-2 font-medium transition-colors duration-[160ms] ${
                tab === key
                  ? "border-accent text-text-primary"
                  : "border-transparent text-text-secondary hover:text-text-primary"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-3 flex items-center gap-2 rounded-[6px] border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {tab === "commentary" && (
        <div className="min-h-0 flex-1 divide-y divide-border-subtle overflow-y-auto pr-1">
          {isLoadingComm && commentaries.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-text-secondary">
              <Loader2 className="h-4 w-4 animate-spin text-accent" />
              Loading commentary…
            </div>
          ) : commentaries.length === 0 ? (
            <p className="py-6 text-center text-xs text-text-muted">
              <Radio className="mx-auto mb-2 h-4 w-4 text-text-muted" />
              No ball-by-ball commentary recorded yet.
            </p>
          ) : (
            commentaries.map((item) => (
              <div key={item.id} className="py-2.5 text-[13px] leading-relaxed text-text-primary">
                <span className="mr-2 font-mono text-xs text-text-muted">#{item.ballSeq}</span>
                {item.text}
              </div>
            ))
          )}
        </div>
      )}

      {tab === "ask" && (
        <div className="flex min-h-0 flex-1 flex-col justify-between gap-3">
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    setQuestion(q);
                    void submitQuestion(q);
                  }}
                  className="rounded-[6px] border border-border-subtle px-2.5 py-1 text-left text-xs text-text-secondary transition-colors duration-[160ms] hover:border-border-control hover:text-text-primary"
                >
                  {q}
                </button>
              ))}
            </div>

            {lastAsked && (
              <div className="ml-auto max-w-[90%] rounded-[6px] bg-bg-elevated px-3 py-2 text-right text-xs text-text-primary">
                {lastAsked}
              </div>
            )}

            {answer && (
              <div className="border-l-2 border-accent pl-3 text-[13px] leading-relaxed text-text-primary">
                {answer}
              </div>
            )}
          </div>

          <form onSubmit={(e) => void handleAsk(e)} className="flex gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={authToken ? "Ask about this match…" : "Sign in to ask"}
              disabled={!authToken || isAsking}
              className="min-h-[44px] flex-1 rounded-[6px] border border-border-control bg-bg-primary px-3 text-sm text-text-primary placeholder:text-text-muted disabled:opacity-50"
            />
            <button
              type="button"
              onClick={handleVoiceAsk}
              disabled={!authToken || isAsking || isListening}
              aria-label="Voice ask"
              title="Ask with voice"
              className={`inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[6px] border border-border-control transition-colors duration-[160ms] hover:bg-bg-elevated disabled:opacity-50 ${
                isListening ? "text-live border-live" : "text-text-secondary"
              }`}
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <button
              type="submit"
              disabled={!authToken || isAsking || !question.trim()}
              aria-label="Ask match"
              className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[6px] bg-accent text-bg-primary transition-colors duration-[160ms] hover:bg-accent-pressed disabled:opacity-50"
            >
              {isAsking ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          </form>
        </div>
      )}

      {tab === "summary" && (
        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          {isLoadingSummary && !summary ? (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-text-secondary">
              <Loader2 className="h-4 w-4 animate-spin text-accent" />
              Generating summary…
            </div>
          ) : (
            <div className="space-y-3">
              <p className="border-l-2 border-accent pl-3 text-[13px] leading-relaxed text-text-primary">
                {summary ?? "No summary available yet."}
              </p>
              <button
                type="button"
                onClick={() => void loadSummary()}
                className="text-xs font-medium text-accent hover:text-accent-pressed"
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
