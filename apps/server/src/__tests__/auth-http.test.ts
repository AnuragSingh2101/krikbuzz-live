import assert from "node:assert/strict";
import http from "node:http";
import { after, before, describe, it } from "node:test";

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret";
process.env.DATABASE_URL =
  process.env.DATABASE_URL || "postgresql://test:test@127.0.0.1:5432/test";

describe("HTTP Auth & Validation Integration", () => {
  let server: http.Server;
  let baseUrl = "";

  before(async () => {
    const { createApp } = await import("../app.js");
    server = http.createServer(createApp());
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", resolve);
    });
    const addr = server.address();
    assert.ok(addr && typeof addr === "object");
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it("rejects unauthenticated requests to protected endpoints with 401", async () => {
    const endpoints: Array<[string, string]> = [
      ["GET", "/api/admin/overview"],
      ["GET", "/api/admin/users"],
      ["POST", "/api/admin/matches"],
      ["POST", "/api/matches/demo/predictions"],
      ["POST", "/api/matches/demo/chat"],
      ["POST", "/api/matches/demo/ask"],
    ];

    for (const [method, path] of endpoints) {
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: method === "POST" ? JSON.stringify({}) : undefined,
      });
      assert.equal(res.status, 401, `Expected 401 for ${method} ${path}, got ${res.status}`);
    }
  });

  it("rejects invalid signup/login payloads with 400", async () => {
    const signup = await fetch(`${baseUrl}/api/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "", email: "not-an-email", password: "123" }),
    });
    assert.equal(signup.status, 400);

    const login = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "bad", password: "" }),
    });
    assert.equal(login.status, 400);
  });
});
