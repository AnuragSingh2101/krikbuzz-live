import type { Server as HttpServer } from "node:http";
import jwt from "jsonwebtoken";
import { WebSocketServer, WebSocket } from "ws";
import { prisma } from "./db.js";
import { env } from "./env.js";
import { getEventBus } from "./pubsub.js";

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
let heartbeatTimer: NodeJS.Timeout | null = null;
let unsubscribeBus: (() => void) | null = null;
const WS_BUS_CHANNEL = "krikbuzz:ws";
const clientsByMatch = new Map<string, Set<WebSocket>>();
const MAX_OUTBOUND_BUFFER_BYTES = 1_000_000; // 1 MB backpressure cap

function deliverToLocalClients(matchId: string, serialized: string): void {
  const clients = clientsByMatch.get(matchId);
  if (!clients || clients.size === 0) return;

  for (const client of clients) {
    if (
      client.readyState === WebSocket.OPEN &&
      client.bufferedAmount <= MAX_OUTBOUND_BUFFER_BYTES
    ) {
      client.send(serialized);
    }
  }
}

export function attachWebSocketServer(server: HttpServer): WebSocketServer {
  if (wss) return wss;

  wss = new WebSocketServer({ server, path: "/ws" });

  // Subscribe to EventBus so events from any backend instance reach local clients.
  unsubscribeBus = getEventBus().subscribe(WS_BUS_CHANNEL, (raw) => {
    try {
      const parsed = JSON.parse(raw) as { matchId?: string };
      if (parsed.matchId) {
        deliverToLocalClients(parsed.matchId, raw);
      }
    } catch {
      // Ignore malformed bus messages.
    }
  });

  // Ping/pong heartbeat every 30s to clean up dead sockets.
  heartbeatTimer = setInterval(() => {
    if (!wss) return;
    for (const client of wss.clients) {
      const alive = (client as WebSocket & { isAlive?: boolean }).isAlive;
      if (alive === false) {
        client.terminate();
        continue;
      }
      (client as WebSocket & { isAlive?: boolean }).isAlive = false;
      client.ping();
    }
  }, 30_000);

  wss.on("connection", (ws, req) => {
    (ws as WebSocket & { isAlive?: boolean }).isAlive = true;
    ws.on("pong", () => {
      (ws as WebSocket & { isAlive?: boolean }).isAlive = true;
    });

    const url = new URL(req.url ?? "/ws", "http://localhost");
    const matchId = url.searchParams.get("matchId") ?? "default";
    const sinceParam = url.searchParams.get("since");
    const token = url.searchParams.get("token");

    // Optional JWT verification (rejects malformed tokens if supplied).
    if (token) {
      try {
        jwt.verify(token, env.JWT_SECRET);
      } catch {
        ws.close(4001, "Invalid token");
        return;
      }
    }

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

    // Ordered replay backlog when client supplies ?since=<seq>
    if (sinceParam !== null) {
      const since = Number(sinceParam);
      if (Number.isInteger(since) && since >= 0) {
        prisma.ball
          .findMany({
            where: { matchId, seq: { gt: since } },
            orderBy: { seq: "asc" },
            take: 200,
          })
          .then((missed) => {
            for (const ball of missed) {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(
                  JSON.stringify({
                    type: "ball",
                    matchId,
                    seq: ball.seq,
                    payload: ball,
                  } satisfies BallEvent)
                );
              }
            }
          })
          .catch((err) => {
            console.warn("WS replay failed:", (err as Error).message);
          });
      }
    }
  });

  return wss;
}

function broadcast(_matchId: string, event: OutgoingEvent): void {
  const message = JSON.stringify(event);
  void getEventBus()
    .publish(WS_BUS_CHANNEL, message)
    .catch((err) => {
      console.warn("EventBus publish failed:", (err as Error).message);
    });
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

export function getConnectedClientCount(): number {
  let total = 0;
  for (const set of clientsByMatch.values()) {
    total += set.size;
  }
  return total;
}

export function closeWebSocketServer(): void {
  if (unsubscribeBus) {
    unsubscribeBus();
    unsubscribeBus = null;
  }
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  if (wss) {
    wss.close();
    wss = null;
  }
  clientsByMatch.clear();
}
