"use client";

import { type KeyboardEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  Loader2,
  MessageSquare,
  Send,
  ShieldAlert,
  Wifi,
} from "lucide-react";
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
  currentUserId?: string;
  refreshKey?: number;
}

function mergeUnique(existing: ChatMessageItem[], incoming: ChatMessageItem): ChatMessageItem[] {
  if (existing.some((m) => m.id === incoming.id)) {
    return existing;
  }
  return [...existing, incoming];
}

export function ChatPanel({ matchId, authToken, currentUserId, refreshKey = 0 }: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [text, setText] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [feedback, setFeedback] = useState<{
    kind: "error" | "moderation" | "rate_limit";
    text: string;
  } | null>(null);

  const listContainerRef = useRef<HTMLDivElement>(null);
  const isNearBottomRef = useRef(true);

  const handleScroll = () => {
    const el = listContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 60;
    isNearBottomRef.current = nearBottom;
    if (nearBottom && unreadCount > 0) {
      setUnreadCount(0);
    }
  };

  const scrollToBottom = () => {
    const el = listContainerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    isNearBottomRef.current = true;
    setUnreadCount(0);
  };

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
          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            if (!isNearBottomRef.current) {
              setUnreadCount((c) => c + 1);
            }
            return [...prev, incoming];
          });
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
    if (isNearBottomRef.current) {
      const el = listContainerRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    }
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
            ? `Blocked (${body.category ?? "moderation"}): ${body.reason}`
            : (body.error ?? "Message rejected by moderation."),
        });
        return;
      }

      if (res.status === 429) {
        const wait = body.retryAfterSeconds ? ` Retry in ${body.retryAfterSeconds}s.` : "";
        setFeedback({
          kind: "rate_limit",
          text: `${body.error ?? "Rate limit exceeded."}${wait}`,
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
        isNearBottomRef.current = true;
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
      className="flex h-[420px] flex-col rounded-[10px] border border-border-strong bg-bg-secondary p-5"
    >
      <div className="mb-3 flex shrink-0 items-center justify-between border-b border-border-subtle pb-3">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-text-primary">
          <MessageSquare className="h-4 w-4 text-accent" />
          Fan Chat
        </h2>
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
            wsConnected ? "text-success" : "text-text-muted"
          }`}
        >
          <Wifi className="h-3.5 w-3.5" />
          {wsConnected ? "Live" : "Offline"}
        </span>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`mb-2 flex shrink-0 items-start gap-2 rounded-[6px] border px-3 py-2 text-xs ${
            feedback.kind === "moderation"
              ? "border-live/40 bg-live/10 text-live"
              : "border-warning/40 bg-warning/10 text-warning"
          }`}
        >
          {feedback.kind === "moderation" ? (
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span className="break-words">{feedback.text}</span>
        </div>
      )}

      <div className="relative min-h-0 flex-1">
        <div
          ref={listContainerRef}
          onScroll={handleScroll}
          className="h-full divide-y divide-border-subtle overflow-y-auto pr-1"
        >
          {isLoading && messages.length === 0 ? (
            <div className="flex h-full items-center justify-center gap-2 text-xs text-text-secondary">
              <Loader2 className="h-4 w-4 animate-spin text-accent" />
              Loading chat…
            </div>
          ) : messages.length === 0 ? (
            <p className="flex h-full items-center justify-center text-xs text-text-muted">
              No messages yet.
            </p>
          ) : (
            messages.map((msg) => {
              const isMine = currentUserId !== undefined && msg.userId === currentUserId;
              return (
                <div
                  key={msg.id}
                  className={`py-2.5 text-[13px] ${isMine ? "bg-accent/5 px-2 rounded-[6px]" : ""}`}
                >
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-accent">
                      {msg.name || "Fan"}
                      {isMine ? " (You)" : ""}
                    </span>
                    <span className="font-mono tabular-nums text-text-muted">
                      {new Date(msg.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="mt-0.5 whitespace-pre-wrap break-words text-text-primary">
                    {msg.text}
                  </p>
                </div>
              );
            })
          )}
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={scrollToBottom}
            className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-bg-primary shadow-md transition-colors duration-[160ms] hover:bg-accent-pressed"
          >
            <ArrowDown className="h-3 w-3" />
            {unreadCount} new
          </button>
        )}
      </div>

      <div className="mt-3 shrink-0 space-y-1.5 border-t border-border-subtle pt-3">
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            value={text}
            maxLength={MAX_MESSAGE_LENGTH}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            aria-label="Chat message"
            placeholder={authToken ? "Message (Enter to send)" : "Sign in to chat"}
            disabled={!authToken || isSending}
            className="flex-1 resize-none rounded-[6px] border border-border-control bg-bg-primary px-3 py-2 text-sm text-text-primary placeholder:text-text-muted disabled:opacity-50"
          />
          <button
            type="button"
            onClick={() => void sendMessage()}
            disabled={!authToken || isSending || !text.trim()}
            aria-label="Send message"
            className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[6px] bg-accent text-bg-primary transition-colors duration-[160ms] hover:bg-accent-pressed disabled:opacity-50"
          >
            {isSending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </button>
        </div>
        <div className="flex items-center justify-between text-xs text-text-muted">
          <span>Moderated · 5/10s</span>
          <span className="font-mono tabular-nums">
            {text.length}/{MAX_MESSAGE_LENGTH}
          </span>
        </div>
      </div>
    </section>
  );
}
