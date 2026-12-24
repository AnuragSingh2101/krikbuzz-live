import type { Server as HttpServer } from "node:http";
import { WebSocketServer, WebSocket } from "ws";

export interface PredictionScoredEvent {
  type: "prediction_scored";
  matchId: string;
  innings: number;
  over: number;
  actualRuns: number;
}

export interface BallEvent {
  type: "ball";
  matchId: string;
  seq: number;
  payload: unknown;
}

export interface ChatMessageEvent {
  type: "chat_message";
  matchId: string;
  message: {
    id: string;
    userId: string;
    name: string;
    text: string;
    createdAt: string;
  };
}

export interface CommentaryEvent {
  type: "commentary";
  matchId: string;
  ballSeq: number;
  commentary: {
    id: string;
    text: string;
    createdAt: string;
  };
}

type OutgoingEvent = PredictionScoredEvent | BallEvent | ChatMessageEvent | CommentaryEvent;

let wss: WebSocketServer | null = null;
const clientsByMatch = new Map<string, Set<WebSocket>>();

export function attachWebSocketServer(server: HttpServer): WebSocketServer {
  if (wss) return wss;

  wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", (ws, req) => {
    const url = new URL(req.url ?? "/ws", "http://localhost");
    const matchId = url.searchParams.get("matchId") ?? "default";

    let set = clientsByMatch.get(matchId);
    if (!set) {
      set = new Set();
      clientsByMatch.set(matchId, set);
    }
    set.add(ws);

    ws.on("close", () => {
      set?.delete(ws);
      if (set && set.size === 0) {
        clientsByMatch.delete(matchId);
      }
    });
  });

  return wss;
}

function broadcast(matchId: string, event: OutgoingEvent): void {
  const clients = clientsByMatch.get(matchId);
  if (!clients || clients.size === 0) return;

  const message = JSON.stringify(event);
  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  }
}

export function broadcastBall(matchId: string, seq: number, payload: unknown): void {
  broadcast(matchId, { type: "ball", matchId, seq, payload });
}

export function broadcastPredictionScored(
  matchId: string,
  innings: number,
  over: number,
  actualRuns: number
): void {
  broadcast(matchId, {
    type: "prediction_scored",
    matchId,
    innings,
    over,
    actualRuns,
  });
}

/**
 * Broadcasts an already-moderated, already-persisted chat message
 * only to clients subscribed to the given match.
 */
export function broadcastChatMessage(
  matchId: string,
  message: ChatMessageEvent["message"]
): void {
  broadcast(matchId, {
    type: "chat_message",
    matchId,
    message,
  });
}

/**
 * Broadcasts persisted AI commentary only to clients subscribed to the match.
 */
export function broadcastCommentary(
  matchId: string,
  ballSeq: number,
  commentary: CommentaryEvent["commentary"]
): void {
  broadcast(matchId, {
    type: "commentary",
    matchId,
    ballSeq,
    commentary,
  });
}

export function closeWebSocketServer(): void {
  if (wss) {
    wss.close();
    wss = null;
  }
  clientsByMatch.clear();
}
