import type { Server as HttpServer } from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import type { PrismaClient } from "./generated/prisma/client.js";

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

type OutgoingEvent = PredictionScoredEvent | BallEvent | ChatMessageEvent;

let wss: WebSocketServer | null = null;
const clientsByMatch = new Map<string, Set<WebSocket>>();
const pendingMessagesByMatch = new Map<string, Set<string>>();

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

    // Track pending message IDs to prevent duplicates
    if (!pendingMessagesByMatch.has(matchId)) {
      pendingMessagesByMatch.set(matchId, new Set());
    }
    const pendingMessages = pendingMessagesByMatch.get(matchId)!;

    ws.on("close", () => {
      set?.delete(ws);
      if (set && set.size === 0) {
        clientsByMatch.delete(matchId);
      }
      // Clean up pending messages for this client
      // (client-side tracking handled by frontend)
    });

    // Handle incoming messages from this client (e.g., chat send)
    ws.on("message", (data) => {
      try {
        const message = JSON.parse(data.toString());

        // Handle chat_message send
        if (message.type === "chat_message_send" && message.matchId && message.text) {
          // Check for duplicate
          if (pendingMessages.has(message.id)) {
            // Already processed, ignore
            return;
          }
          pendingMessages.add(message.id);

          // Broadcast the new chat message to all clients in this match
          broadcast(matchId, {
            type: "chat_message",
            matchId: message.matchId,
            message: {
              id: message.id,
              userId: message.userId,
              name: message.name,
              text: message.text,
              createdAt: new Date().toISOString(),
            },
          });

          // Remove from pending after a short delay to prevent duplicate
          setTimeout(() => {
            pendingMessages.delete(message.id);
          }, 30000); // 30 second window
        }
      } catch (error) {
        console.error("Failed to parse WebSocket message:", error);
      }
    });
  });

  return wss;
}

/**
 * Broadcast a chat message to all clients subscribed to a match.
 * 
 * @param matchId The match ID
 * @param message The chat message to broadcast
 * @param id Unique message ID to prevent duplicates
 */
export function broadcastChatMessage(
  matchId: string,
  message: Omit<ChatMessageEvent["message"], "id">,
  id: string
): void {
  const event: ChatMessageEvent = {
    type: "chat_message",
    matchId,
    message: {
      id,
      userId: message.userId,
      name: message.name,
      text: message.text,
      createdAt: new Date().toISOString(),
    },
  };

  broadcast(matchId, event);
}

/**
 * Broadcast only approved, persisted messages via WebSocket.
 * 
 * @param matchId The match ID
 * @param prisma The Prisma client instance type
 */
export async function broadcastApprovedMessage(
  matchId: string,
  messageText: string,
  userId: string,
  prisma: PrismaClient
): Promise<void> {
  // Check if message already exists (idempotency)
  const existing = await prisma.chatMessage.findFirst({
    where: {
      matchId,
      userId,
      text: messageText,
      moderationStatus: "approved",
    },
  });

  if (existing) {
    // Message already persisted; just broadcast it
    const wsClients = getClients(matchId);
    const user = await prisma.user.findUnique({ where: { id: existing.userId } });
    const messageEvent: ChatMessageEvent = {
      type: "chat_message",
      matchId,
      message: {
        id: existing.id,
        userId: existing.userId,
        name: user?.name || "Unknown",
        text: existing.text,
        createdAt: existing.createdAt.toISOString(),
      },
    };
    broadcast(matchId, messageEvent);
    return;
  }

  // Persist the approved message
  const created = await prisma.chatMessage.create({
    data: {
      text: messageText,
      userId,
      matchId,
      moderationStatus: "approved",
    },
  });

  // Broadcast to WebSocket clients
  const user = await prisma.user.findUnique({ where: { id: created.userId } });
  const messageEvent: ChatMessageEvent = {
    type: "chat_message",
    matchId,
    message: {
      id: created.id,
      userId: created.userId,
      name: user?.name || "Unknown",
      text: created.text,
      createdAt: created.createdAt.toISOString(),
    },
  };
  broadcast(matchId, messageEvent);
}

/**
 * Get connected WebSocket clients for a match.
 */
function getClients(matchId: string): Set<WebSocket> {
  return clientsByMatch.get(matchId) || new Set();
}

/**
 * Broadcast an event to all clients subscribed to a match.
 */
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

export function closeWebSocketServer(): void {
  if (wss) {
    wss.close();
    wss = null;
  }
  clientsByMatch.clear();
  pendingMessagesByMatch.clear();
}