"use client";

import { type KeyboardEvent, useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Loader2, MessageSquare, Send, ShieldAlert, Wifi } from "lucide-react";
import { env } from "@/lib/env";

const MAX_MESSAGE_LENGTH = 500;

interface ChatMessageItem {
  id: string;
  userId: string;
  name: string;
  text: string;
  createdAt: string;
}

interface ChatPanelProps {
  matchId: string;
  authToken?: string;
  refreshKey?: number;
}

function mergeUnique(existing: ChatMessageItem[], incoming: ChatMessageItem): ChatMessageItem[] {
  if (existing.some((m) => m.id === incoming.id)) {
    return existing;
  }
  return [...existing, incoming];
}

export function ChatPanel({ matchId, authToken, refreshKey = 0 }: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [text, setText] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: "error" | "moderation" | "rate_limit";
    text: string;
  } | null>(null);
  const listEndRef = useRef<HTMLDivElement>(null);

  const loadMessages = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`${env.NEXT_PUBLIC_API_URL}/api/matches/${matchId}/chat?limit=50`);
      if (!res.ok) {
        throw new Error(`${res.status} ${res.statusText}`);
      }
      const data = (await res.json()) as { messages?: ChatMessageItem[] };
      setMessages(Array.isArray(data.messages) ? data.messages : []);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Failed to load chat messages",
      });
    } finally {
      setIsLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages, refreshKey]);

  // Subscribe to real-time chat_message events on the existing match WebSocket.
  useEffect(() => {
    if (!matchId) return;
    const wsBase = env.NEXT_PUBLIC_API_URL.replace(/^http/, "ws");
    const socket = new WebSocket(`${wsBase}/ws?matchId=${encodeURIComponent(matchId)}`);

    socket.onopen = () => setWsConnected(true);
    socket.onclose = () => setWsConnected(false);
    socket.onerror = () => setWsConnected(false);
    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(String(event.data)) as {
          type?: string;
          message?: ChatMessageItem;
        };
        if (data.type === "chat_message" && data.message) {
          const incoming = data.message;
          setMessages((prev) => mergeUnique(prev, incoming));
        }
      } catch {
        // Ignore malformed frames.
      }
    };

    return () => {
      socket.close();
    };
  }, [matchId]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const sendMessage = async () => {
    const trimmed = text.trim();
    if (!trimmed || isSending) return;

    if (!authToken) {
      setFeedback({ kind: "error", text: "Sign in to send a chat message." });
      return;
    }

    setIsSending(true);
    setFeedback(null);
    try {
      const res = await fetch(`${env.NEXT_PUBLIC_API_URL}/api/matches/${matchId}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ text: trimmed }),
      });

      const body = (await res.json()) as {
        error?: string;
        reason?: string;
        category?: string;
        retryAfterSeconds?: number;
        message?: ChatMessageItem;
      };

      if (res.status === 422) {
        setFeedback({
          kind: "moderation",
          text: body.reason
            ? `Message blocked (${body.category ?? "moderation"}): ${body.reason}`
            : (body.error ?? "Message rejected by AI moderation."),
        });
        return;
      }

      if (res.status === 429) {
        const wait = body.retryAfterSeconds ? ` Try again in ${body.retryAfterSeconds}s.` : "";
        setFeedback({
          kind: "rate_limit",
          text: `${body.error ?? "Too many messages."}${wait}`,
        });
        return;
      }

      if (!res.ok) {
        setFeedback({
          kind: "error",
          text: body.reason ?? body.error ?? "Failed to send message.",
        });
        return;
      }

      if (body.message) {
        const approved = body.message;
        setMessages((prev) => mergeUnique(prev, approved));
      }
      setText("");
    } catch {
      setFeedback({ kind: "error", text: "Network error sending message." });
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  return (
    <section
      aria-label="Fan Chat"
      className="flex flex-col rounded-2xl border border-slate-800 bg-pitch-900/80 p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold text-white">
          <MessageSquare className="h-5 w-5 text-turf-400" />
          Fan Chat
        </h2>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
            wsConnected
              ? "border-turf-500/30 bg-turf-500/10 text-turf-400"
              : "border-slate-800 bg-pitch-950 text-slate-400"
          }`}
        >
          <Wifi className="h-3 w-3" />
          {wsConnected ? "Live" : "Offline"}
        </span>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`mb-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
            feedback.kind === "moderation"
              ? "border-red-500/30 bg-red-500/10 text-red-300"
              : "border-amber-500/30 bg-amber-500/10 text-amber-300"
          }`}
        >
          {feedback.kind === "moderation" ? (
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="mb-4 max-h-72 flex-1 space-y-2 overflow-y-auto pr-1">
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-turf-400" />
            Loading chat…
          </div>
        ) : messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            No messages yet — start the conversation!
          </p>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className="rounded-lg border border-slate-800/80 bg-pitch-950/60 px-3 py-2 text-sm"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-turf-400">{msg.name || "Fan"}</span>
                <span className="text-slate-500">
                  {new Date(msg.createdAt).toLocaleTimeString()}
                </span>
              </div>
              <p className="mt-1 whitespace-pre-wrap break-words text-slate-200">{msg.text}</p>
            </div>
          ))
        )}
        <div ref={listEndRef} />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            value={text}
            maxLength={MAX_MESSAGE_LENGTH}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            aria-label="Chat message"
            placeholder={
              authToken ? "Share your thoughts… (Enter to send, Shift+Enter newline)" : "Sign in to chat"
            }
            disabled={!authToken || isSending}
            className="flex-1 resize-none rounded-lg border border-slate-700 bg-pitch-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 disabled:opacity-50"
          />
          <button
            type="button"
            onClick={() => void sendMessage()}
            disabled={!authToken || isSending || !text.trim()}
            aria-label="Send message"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-turf-500 text-pitch-950 transition-colors hover:bg-turf-400 disabled:opacity-50"
          >
            {isSending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </button>
        </div>
        <div className="flex items-center justify-between text-[11px] text-slate-500">
          <span>AI-moderated · 5 msgs / 10s</span>
          <span className="tabular-nums">
            {text.length}/{MAX_MESSAGE_LENGTH}
          </span>
        </div>
      </div>
    </section>
  );
}
