import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateDelivery } from "../utils/matchengine.js";

describe("matchengine regression tests", () => {
  it("never emits cumulative wicket counts (always 0 or 1 per ball)", () => {
    let lastSeq = 0;
    let lastInfo: { innings: number; overNumber: number; ballNumber: number } | undefined;
    let totalWickets = 0;

    for (let i = 0; i < 200; i++) {
      const ball = generateDelivery(lastSeq, lastInfo);
      assert.ok(
        ball.wickets === 0 || ball.wickets === 1,
        `Expected wickets to be 0 or 1, got ${ball.wickets}`
      );
      if (ball.wickets === 1) {
        assert.equal(ball.eventType, "wicket");
        assert.equal(ball.legalDelivery, true);
      }
      totalWickets += ball.wickets;
      lastSeq = ball.seq;
      lastInfo = {
        innings: ball.innings,
        overNumber: ball.overNumber,
        ballNumber: ball.ballNumber,
      };
    }

    assert.ok(totalWickets <= 200);
  });

  it("uses 1-indexed overNumber and ballNumber in range 1..6", () => {
    const first = generateDelivery(0);
    assert.equal(first.overNumber, 1);
    assert.equal(first.ballNumber, 1);

    let prev = first;
    for (let i = 0; i < 100; i++) {
      const next = generateDelivery(prev.seq, {
        innings: prev.innings,
        overNumber: prev.overNumber,
        ballNumber: prev.ballNumber,
      });
      assert.ok(next.overNumber >= 1);
      assert.ok(next.ballNumber >= 1 && next.ballNumber <= 6);
      assert.equal(next.seq, prev.seq + 1);
      prev = next;
    }
  });
});
