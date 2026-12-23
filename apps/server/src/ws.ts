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

type OutgoingEvent = PredictionScoredEvent | BallEvent;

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

export function closeWebSocketServer(): void {
  if (wss) {
    wss.close();
    wss = null;
  }
  clientsByMatch.clear();
}
