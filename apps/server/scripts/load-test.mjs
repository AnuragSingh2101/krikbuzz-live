/**
 * Reproducible local load test for Krikbuzz Live (HTTP + WebSocket fanout).
 * Usage: node apps/server/scripts/load-test.mjs [clients=50] [matchId=demo] [port=4000]
 */
import WebSocket from "ws";

const clientCount = Number(process.argv[2] ?? 50);
const matchId = process.argv[3] ?? "demo";
const port = Number(process.argv[4] ?? 4000);
const httpBase = `http://127.0.0.1:${port}`;
const wsUrl = `ws://127.0.0.1:${port}/ws?matchId=${encodeURIComponent(matchId)}`;

async function main() {
  const start = Date.now();
  let connected = 0;
  let failed = 0;

  // 1. Check HTTP health latency
  const h0 = Date.now();
  const healthRes = await fetch(`${httpBase}/api/health`);
  const healthMs = Date.now() - h0;
  console.log(`GET /api/health -> ${healthRes.status} (${healthMs}ms)`);

  // 2. Open concurrent WebSocket connections
  const sockets = await Promise.all(
    Array.from({ length: clientCount }, () =>
      new Promise((resolve) => {
        const ws = new WebSocket(wsUrl);
        const timer = setTimeout(() => {
          failed++;
          ws.terminate();
          resolve(null);
        }, 5000);

        ws.on("open", () => {
          clearTimeout(timer);
          connected++;
          resolve(ws);
        });
        ws.on("error", () => {
          clearTimeout(timer);
          failed++;
          resolve(null);
        });
      })
    )
  );

  const mem = process.memoryUsage();
  console.log(
    JSON.stringify(
      {
        targetClients: clientCount,
        connected,
        failed,
        durationMs: Date.now() - start,
        rssMb: Math.round(mem.rss / 1024 / 1024),
      },
      null,
      2
    )
  );

  for (const ws of sockets) {
    if (ws) ws.close();
  }
}

main().catch((err) => {
  console.error("Load test failed:", err);
  process.exit(1);
});
