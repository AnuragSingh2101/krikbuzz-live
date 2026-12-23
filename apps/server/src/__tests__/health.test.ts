import assert from "node:assert/strict";
import http from "node:http";
import { after, before, describe, it } from "node:test";

// Ensure required env vars have safe test defaults before importing app.ts.
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret";
process.env.DATABASE_URL =
  process.env.DATABASE_URL || "postgresql://test:test@127.0.0.1:5432/test";

describe("GET /api/health", () => {
  let server: http.Server;
  let baseUrl = "";

  before(async () => {
    const { createApp } = await import("../app.js");
    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", resolve);
    });
    const address = server.address();
    assert.ok(address && typeof address === "object", "Expected server to bind to an IP address");
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('returns HTTP 200 and exactly {"status":"ok"}', async () => {
    const response = await fetch(`${baseUrl}/api/health`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /application\/json/);

    const body = await response.json();
    assert.deepEqual(body, { status: "ok" });
  });
});
