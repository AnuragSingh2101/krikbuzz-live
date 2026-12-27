import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { InMemoryEventBus } from "../pubsub.js";
import { generateInningsSummary } from "../ai/ai-provider.js";

describe("G1 & G2: Pub/Sub Fanout & 3-Highlight Innings Summary", () => {
  it("G1: fans out published match events to multiple subscribed handlers", async () => {
    const bus = new InMemoryEventBus();
    const receivedA: string[] = [];
    const receivedB: string[] = [];

    const unsubA = bus.subscribe("krikbuzz:ws", (msg) => receivedA.push(msg));
    const unsubB = bus.subscribe("krikbuzz:ws", (msg) => receivedB.push(msg));

    const payload = JSON.stringify({ type: "ball", matchId: "demo", seq: 42 });
    await bus.publish("krikbuzz:ws", payload);

    assert.deepEqual(receivedA, [payload]);
    assert.deepEqual(receivedB, [payload]);

    unsubA();
    unsubB();
    await bus.close();
  });

  it("G2: generates a completed innings summary with 3 numbered highlights", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const summary = await generateInningsSummary({
        matchTitle: "IND vs AUS",
        teamA: "India",
        teamB: "Australia",
        innings: 1,
        status: "completed",
        totalRuns: 184,
        totalWickets: 6,
        overs: "20.0",
        runRate: "9.20",
        fours: 15,
        sixes: 8,
        topScorer: "V. Kohli (72 runs)",
        inProgress: false,
      });

      assert.match(summary, /Completed innings summary/i);
      assert.match(summary, /1\. Score & Tempo:/);
      assert.match(summary, /2\. Boundary Count:/);
      assert.match(summary, /3\. Top Scorer: V\. Kohli \(72 runs\)/);
    } finally {
      if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    }
  });
});
