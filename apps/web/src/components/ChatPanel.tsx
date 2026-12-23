/**
 * ChatPanel Component
 * 
 * Features:
 - Display recent messages with sender name and timestamp
 - Message input with character counter (max 500)
 - Send button with loading state
 - Enter to send, Shift+Enter for newline
 - Moderation rejection feedback
 - Rate-limit feedback
 - Connection status indicator
 - Empty state when no messages
 - Mobile-first responsive design
 * 
 * Integrates with:
 - REST API: GET /api/matches/:id/chat?limit=50&cursor=
 - WebSocket: /ws?matchId=...&since=0 (listens for chat_message events)
 - POST /api/matches/:id/chat for sending messages
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, useParams } from "next/navigation";
import { axios } from "@/lib/api";
import { 
  Loader2, 
  MessageCircle, 
  Microscope, 
  AlertCircle,
  Loader3,
  Send,
  XCircle,
  Info,
} from "lucide-react";

interface ChatMessage {
  id: string;
  senderName: string;
  text: string;
  createdAt: string;
  moderationStatus: "approved" | "rejected";
}

interface ChatPanelProps {
  matchId: string;
}

export function ChatPanel({ matchId }: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState<{
    type: "idle" | "sending" | "error" | "rate-limited";
    message: string;
  }>({ type: "idle", message: "" });
  const [inputValue, setInputValue] = useState("");
  const [showCounter, setShowCounter] = useState(true);
  const nav = useNavigate();
  const ref = useRef<HTMLTextAreaElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const lastSeqRef = useRef(0);
  const isMounted = useRef(true);

  const params = useParams<{ id: string }>();

  // Fetch chat history when component mounts or match changes
  useEffect(() => {
    if (!matchId) return;

    let abortController: AbortController | null = null;

    const fetchChatHistory = async () => {
      setIsLoading(true);
      try {
        const response = await axios.get(
          `/api/matches/${matchId}/chat?limit=50&cursor=`,
          { signal: abortController?.signal }
        );
        setMessages(response.data.messages || []);
        setIsLoading(false);
      } catch (err) {
        console.error("Failed to fetch chat history:", err);
        setStatus({
          type: "error",
          message: "Failed to load chat history",
        });
        setIsLoading(false);
      }
    };

    fetchChatHistory();

    // Cleanup
    return () => {
      isMounted.current = false;
      if (abortController) abortController.abort();
      // WebSocket cleanup handled separately
    };
  }, [matchId]);

  // WebSocket connection for real-time messages
  useEffect(() => {
    if (!matchId) return;

    const wsUrl = `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${
      window.location.host
    }/ws?matchId=${matchId}&since=0`;
    const ws = new WebSocket(wsUrl);

    wsRef.current = ws;

    ws.onopen = () => {
      setStatus((prev) => ({
        ...prev,
        type: "idle",
        message: "Connected",
      }));
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data as string);
        
        if (data.type === "chat_message") {
          const { message } = data;
          
          // Check for duplicate - compare with last message
          if (messages.length > 0) {
            const lastMsg = messages[0];
            if (lastMsg.id === message.id) {
              // Duplicate, skip
              return;
            }
          }
          
          // Add new message at the beginning (newest first)
          setMessages((prev) => {
            // Avoid duplicate by ID
            if (prev.some((m) => m.id === message.id)) {
              return prev;
            }
            return [
              {
                id: message.id,
                senderName: message.name,
                text: message.text,
                createdAt: message.createdAt,
                moderationStatus: "approved",
              },
              ...prev.filter((m) => m.id !== message.id),
            ].slice(0, 100); // Limit to 100 messages
          });
        }
      } catch (err) {
        console.error("Failed to parse WebSocket message:", err);
      }
    };

    ws.onclose = () => {
      setStatus((prev) => ({
        ...prev,
        type: "error",
        message: "Disconnected from chat server",
      }));
    };

    ws.onerror = (err) => {
      console.error("WebSocket error:", err);
    };

    // Cleanup on unmount
    return () => {
      isMounted.current = false;
      if (ws) {
        ws.close();
      }
    };
  }, [matchId, messages.length]);

  // Handle form submission
  const onSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      
      if (!inputValue.trim() || !matchId) return;

      setStatus({ type: "sending", message: "Sending..." });
      
      try {
        const response = await axios.post(
          `/api/matches/${matchId}/chat`,
          { text: inputValue }
        );

        // Clear input only after successful submission
        setInputValue("");
        setShowCounter(true);

        // Status updates are handled by the response and WebSocket
      } catch (err: any) {
        // Handle different error types
        if (err.response?.status === 422) {
          // Moderation rejection
          setStatus({
            type: "error",
            message: err.response.data.reason || "Message rejected",
          });
        } else if (err.response?.status === 429) {
          // Rate limited
          setStatus({
            type: "rate-limited",
            message: err.response.data.message || "Rate limited. Try again later.",
            retryAfter: err.response.data.retryAfter,
          });
        } else if (err.response?.status === 503) {
          // AI unavailable
          setStatus({
            type: "error",
            message: "Moderation service unavailable. Try again later.",
          });
        } else if (err.response?.status === 404) {
          // Match not found
          setStatus({
            type: "error",
            message: "Match not found",
          });
        } else {
          // Generic error
          setStatus({
            type: "error",
            message: err.response?.data?.error || "Failed to send message",
          });
        }
      } finally {
        setStatus({ type: "idle", message: "" });
      }
    },
    [matchId, inputValue]
  );

  // Handle key down for sending (Enter to send, Shift+Enter for newline)
  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      // Shift+Enter for newline
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        onSubmit(e as React.FormEvent);
      } else if (e.key === "Enter" && e.shiftKey) {
        // Insert newline in textarea
        if (ref.current) {
          const start = ref.current.selectionStart;
          const end = ref.current.selectionEnd;
          const text = ref.current.value;
          ref.current.value =
            text.substring(0, start) + "\n" + text.substring(end);
          ref.current.selectionStart = ref.current.selectionEnd = start + 1;
        }
      }
    },
    [onSubmit]
  );

  // Character counter logic
  const charCount = inputValue.length;
  const remaining = 500 - charCount;
  const isCounterOverflow = remaining < 0;

  // Auto-hide counter when typing starts, show when focused or has text
  useEffect(() => {
    if (inputValue.length > 0 || ref.current?.matches(":focus")) {
      setShowCounter(true);
    } else {
      setShowCounter(false);
    }
  }, [inputValue]);

  return (
    <div className="rounded-2xl border border-slate-800/50 bg-pitch-900/80 backdrop-blur-sm p-6 max-h-[60vh] overflow-y-auto">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-white">
          <MessageCircle className="h-5 w-5 mr-2" /> Chat
        </h2>
        
        <div className="flex items-center gap-2 text-xs text-slate-400">
          {showCounter && (
            <span>{charCount}/500 characters</span>
          )}
          <span className={isCounterOverflow ? "text-red-400" : "text-slate-400"}>
            {remaining > 0 ? remaining : 0} remaining
          </span>
        </div>
      </div>

      {/* Status messages */}
      {status.type !== "idle" && (
        <div className="mb-3 p-3 rounded ${
          status.type === "error"
            ? "bg-slate-950 border border-slate-500/50"
            : status.type === "rate-limited"
              ? "bg-slate-950 border border-amber-500/50"
              : "bg-turf-500/20 text-turf-400"
        }">
          <span className="text-sm">
            {status.message}{" "}{status.retryAfter && (
              <span className="text-amber-400"> (try again in {status.retryAfter}s)</span>
            )}
          </span>
        </div>
      )}

      {/* Chat messages */}
      <div className="flex-1 h-[400px] overflow-y-auto space-y-3">
        {messages.length === 0 ? (
          <div className="text-center py-8 text-slate-500">
            <Info className="h-5 w-5 mx-auto mb-2" />
            <p>No messages yet. Be the first to start the conversation!</p>
          </div>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className`
                  rounded border border-slate-700/50 bg-slate-900/80 p-3 max-w-[90%] 
                  ${msg.senderName === "You" ? "bg-turf-500/20 ml-auto" : "mr-auto"}
                  text-sm
                `
              >
                <div className="flex items-start gap-2">
                  <strong className="text-slate-300">{msg.senderName}</strong>
                  <span className="text-[10px] text-slate-500">{new Date(msg.createdAt).toLocaleTimeString()}</span>
                </div>
                <p className="mt-1 text-white break-normal">{msg.text}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Input area */}
      <form
        onSubmit={onSubmit}
        className="p-3 border-t border-slate-800/50 bg-pitch-900/80"
      >
        <textarea
          ref={ref}
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={onKeyDown}
          maxLength={500}
          rows={1}
          placeholder="Type a message..."
          className`
            w-full bg-slate-800/50 border border-slate-700/50 rounded-pixel 
            p-2 text-slate-100 resize-none focus:outline-none focus:border-turf-500
            text-sm transition-colors
          `
        />
        <button
          type="submit"
          disabled={isLoading || !inputValue.trim() || status.type !== "idle"}
          className`
            w-14 rounded-full bg-turf-500 text-turf-100 hover:bg-turf-400/80 
            font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed
          `
        >
          {status.type === "sending"
            ? <Loader3 className="h-4 w-4" />
            : <Send className="h-4 w-4" />}
        </button>
      </form>
    </div>
  );
}