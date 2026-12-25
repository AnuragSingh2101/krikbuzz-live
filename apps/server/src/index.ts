import http from "node:http";
import { createApp } from "./app.js";
import { prisma } from "./db.js";
import { env } from "./env.js";
import { initializeSimulator, shutdownSimulator } from "./simulator.js";
import { attachWebSocketServer, closeWebSocketServer } from "./ws.js";

const app = createApp();
const server = http.createServer(app);

attachWebSocketServer(server);

server.listen(env.PORT, () => {
  console.log(`Krikbuzz Live API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  console.log(`WebSocket endpoint: ws://localhost:${env.PORT}/ws?matchId=<id>&since=<seq>`);
  console.log(`CORS allowed origin: ${env.CORS_ORIGIN}`);
  initializeSimulator(prisma);
});

function shutdown() {
  shutdownSimulator();
  closeWebSocketServer();
  server.close(() => {
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
