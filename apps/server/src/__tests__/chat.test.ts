import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { InMemoryRateLimiter } from "../middleware/rate-limit.middleware.js";
import {
  GeminiModerationProvider,
  ModerationUnavailableError,
  moderateMessage,
  parseModerationResponse,
  resetModerationProvider,
  setModerationProvider,
} from "../utils/moderation.js";

describe("InMemoryRateLimiter", () => {
  it("allows up to 5 messages per 10s window and blocks the 6th", () => {
    const limiter = new InMemoryRateLimiter({ max: 5, windowMs: 10_000 });
    const start = 1_000_000;

    for (let i = 0; i < 5; i++) {
      const res = limiter.check("user-1", start + i * 500);
      assert.equal(res.allowed, true);
    }

    const blocked = limiter.check("user-1", start + 3_000);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterMs > 0);
  });

  it("resets rate limit after the time window expires", () => {
    const limiter = new InMemoryRateLimiter({ max: 5, windowMs: 10_000 });
    const start = 1_000_000;

    for (let i = 0; i < 5; i++) {
      limiter.check("user-1", start);
    }

    assert.equal(limiter.check("user-1", start + 5_000).allowed, false);
    assert.equal(limiter.check("user-1", start + 10_001).allowed, true);
  });

  it("isolates limits per authenticated user", () => {
    const limiter = new InMemoryRateLimiter({ max: 2, windowMs: 10_000 });
    const now = 2_000_000;

    assert.equal(limiter.check("user-a", now).allowed, true);
    assert.equal(limiter.check("user-a", now).allowed, true);
    assert.equal(limiter.check("user-a", now).allowed, false);
    assert.equal(limiter.check("user-b", now).allowed, true);
  });
});

describe("AI moderation (Gemini)", () => {
  it("approves valid safe cricket banter JSON (including fenced JSON)", () => {
    const result = parseModerationResponse(
      '```json\n{"allowed":true,"category":"safe","reason":"Normal cricket banter"}\n```'
    );
    assert.deepEqual(result, {
      allowed: true,
      category: "safe",
      reason: "Normal cricket banter",
    });
  });

  it("rejects invalid JSON and invalid response structure", () => {
    assert.throws(() => parseModerationResponse("not-json"), ModerationUnavailableError);
    assert.throws(
      () => parseModerationResponse('{"allowed":"yes","category":"safe"}'),
      ModerationUnavailableError
    );
    assert.throws(
      () => parseModerationResponse('{"allowed":true,"category":"unknown","reason":"ok"}'),
      ModerationUnavailableError
    );
  });

  it("approves safe banter and rejects abusive content via mocked provider", async () => {
    setModerationProvider({
      async moderate(text: string) {
        if (text.toLowerCase().includes("idiot")) {
          return {
            allowed: false,
            category: "harassment",
            reason: "Targeted abusive language",
          };
        }
        return {
          allowed: true,
          category: "safe",
          reason: "Normal cricket discussion",
        };
      },
    });

    try {
      const safe = await moderateMessage("What a fantastic six!");
      assert.equal(safe.allowed, true);
      assert.equal(safe.category, "safe");

      const abusive = await moderateMessage("You are an idiot");
      assert.equal(abusive.allowed, false);
      assert.equal(abusive.category, "harassment");
    } finally {
      resetModerationProvider();
    }
  });

  it("fails closed when Gemini API is unavailable", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    const prevEnabled = process.env.AI_MODERATION_ENABLED;
    process.env.GEMINI_API_KEY = "mock-key";
    process.env.AI_MODERATION_ENABLED = "true";

    const provider = new GeminiModerationProvider({
      fetchFn: async () => new Response("Service unavailable", { status: 503 }),
    });

    try {
      await assert.rejects(() => provider.moderate("Hello"), ModerationUnavailableError);
    } finally {
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
      if (prevEnabled === undefined) delete process.env.AI_MODERATION_ENABLED;
      else process.env.AI_MODERATION_ENABLED = prevEnabled;
    }
  });
});
