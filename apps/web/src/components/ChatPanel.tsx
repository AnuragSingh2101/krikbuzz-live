"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";
import { AlertCircle, Loader2, MessageSquare, Send } from "lucide-react";
import { env } from "@/lib/env";

interface ChatMessageItem {
  id: string;
  userId: string;
  userName?: string;
  text: string;
  createdAt: string;
}

interface ChatPanelProps {
  matchId: string;
  authToken?: string;
  refreshKey?: number;
}

export function ChatPanel({ matchId, authToken, refreshKey = 0 }: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [text, setText] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMessages = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`${env.NEXT_PUBLIC_API_URL}/api/matches/${matchId}/chat`);
      if (!res.ok) {
        throw new Error(`${res.status} ${res.statusText}`);
      }
      const data = (await res.json()) as { messages?: ChatMessageItem[] };
      setMessages(Array.isArray(data.messages) ? data.messages : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load chat");
    } finally {
      setIsLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages, refreshKey]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;

    if (!authToken) {
      setError("Sign in to send a chat message.");
      return;
    }

    setIsSending(true);
    setError(null);
    try {
      const res = await fetch(`${env.NEXT_PUBLIC_API_URL}/api/matches/${matchId}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ text: trimmed }),
      });

      const body = (await res.json()) as { error?: string; message?: ChatMessageItem };
      if (!res.ok) {
        setError(body.error ?? "Failed to send message");
        return;
      }

      setText("");
      await loadMessages();
    } catch {
      setError("Network error sending message.");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-800 bg-pitch-900/80 p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-bold text-white">
          <MessageSquare className="h-5 w-5 text-turf-400" />
          Fan Chat
        </h2>
        <span className="text-xs text-slate-400">{messages.length} messages</span>
      </div>

      {error && (
        <div className="mb-3 flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="mb-4 max-h-72 space-y-2 overflow-y-auto pr-1">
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
                <span className="font-semibold text-turf-400">{msg.userName ?? "Fan"}</span>
                <span className="text-slate-500">
                  {new Date(msg.createdAt).toLocaleTimeString()}
                </span>
              </div>
              <p className="mt-1 text-slate-200">{msg.text}</p>
            </div>
          ))
        )}
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="flex gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={authToken ? "Share your thoughts…" : "Sign in to chat"}
          disabled={!authToken || isSending}
          className="flex-1 rounded-lg border border-slate-700 bg-pitch-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={!authToken || isSending || !text.trim()}
          aria-label="Send message"
          className="inline-flex items-center justify-center rounded-lg bg-turf-500 px-3 py-2 text-sm font-semibold text-pitch-950 transition-colors hover:bg-turf-400 disabled:opacity-50"
        >
          {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>
    </section>
  );
}
