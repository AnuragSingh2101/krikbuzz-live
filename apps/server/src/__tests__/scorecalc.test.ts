import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculateFallOfWickets,
  calculateInningsSummary,
  formatOvers,
  type BallData,
} from "../utils/scorecalc.js";

function makeBall(overrides: Partial<BallData> & Pick<BallData, "seq">): BallData {
  return {
    id: `ball-${overrides.seq}`,
    innings: 1,
    overNumber: Math.floor((overrides.seq - 1) / 6) + 1,
    ballNumber: ((overrides.seq - 1) % 6) + 1,
    batter: "R. Sharma",
    bowler: "M. Starc",
    runs: 0,
    extras: 0,
    wickets: 0,
    eventType: "dot",
    ...overrides,
  };
}

describe("scorecalc utilities", () => {
  describe("formatOvers", () => {
    it("handles zero and negative values", () => {
      assert.equal(formatOvers(0), "0.0");
      assert.equal(formatOvers(-3), "0.0");
    });

    it("formats completed overs and partial balls", () => {
      assert.equal(formatOvers(1), "0.1");
      assert.equal(formatOvers(6), "1.0");
      assert.equal(formatOvers(14), "2.2");
      assert.equal(formatOvers(120), "20.0");
    });
  });

  describe("calculateInningsSummary", () => {
    it("returns zeros for an empty array", () => {
      const summary = calculateInningsSummary([]);
      assert.deepEqual(summary, {
        innings: 1,
        totalRuns: 0,
        totalWickets: 0,
        legalOvers: 0,
        legalBalls: 0,
        runRate: 0,
        latestSeq: 0,
        minOverNumber: 0,
        maxOverNumber: 0,
      });
    });

    it("calculates runs, wickets, overs, and run rate for a standard over", () => {
      const balls: BallData[] = [
        makeBall({ seq: 1, runs: 0, eventType: "dot" }),
        makeBall({ seq: 2, runs: 4, eventType: "four" }),
        makeBall({ seq: 3, runs: 1, eventType: "single" }),
        makeBall({ seq: 4, runs: 0, wickets: 1, eventType: "wicket" }),
        makeBall({ seq: 5, runs: 6, eventType: "six" }),
        makeBall({ seq: 6, runs: 1, eventType: "single" }),
      ];

      const summary = calculateInningsSummary(balls);
      assert.equal(summary.innings, 1);
      assert.equal(summary.totalRuns, 12);
      assert.equal(summary.totalWickets, 1);
      assert.equal(summary.legalBalls, 6);
      assert.equal(summary.legalOvers, 1);
      assert.equal(summary.runRate, 12);
      assert.equal(summary.latestSeq, 6);
      assert.equal(summary.minOverNumber, 1);
      assert.equal(summary.maxOverNumber, 1);
    });

    it("excludes wides and no-balls from legal ball count while keeping their runs", () => {
      const balls: BallData[] = [
        makeBall({ seq: 1, runs: 1, extras: 1, eventType: "wide" }),
        makeBall({ seq: 2, runs: 2, extras: 1, eventType: "no-ball" }),
        makeBall({ seq: 3, runs: 4, eventType: "four" }),
        makeBall({ seq: 4, runs: 1, extras: 1, eventType: "bye" }),
      ];

      const summary = calculateInningsSummary(balls);
      assert.equal(summary.totalRuns, 8);
      assert.equal(summary.legalBalls, 2);
      assert.equal(summary.legalOvers, 0);
      assert.equal(summary.runRate, 24);
      assert.equal(summary.latestSeq, 4);
    });

    it("sorts unsorted balls by seq before computing latestSeq", () => {
      const balls: BallData[] = [
        makeBall({ seq: 3, runs: 4, eventType: "four" }),
        makeBall({ seq: 1, runs: 1, eventType: "single" }),
        makeBall({ seq: 2, runs: 0, eventType: "dot" }),
      ];

      const summary = calculateInningsSummary(balls);
      assert.equal(summary.latestSeq, 3);
      assert.equal(summary.totalRuns, 5);
    });
  });

  describe("calculateFallOfWickets", () => {
    it("records cumulative score at each wicket fall", () => {
      const balls: BallData[] = [
        makeBall({ seq: 1, runs: 4, eventType: "four" }),
        makeBall({ seq: 2, runs: 0, wickets: 1, eventType: "wicket" }),
        makeBall({ seq: 3, runs: 6, eventType: "six" }),
        makeBall({ seq: 4, runs: 1, eventType: "single" }),
        makeBall({ seq: 5, runs: 0, wickets: 1, eventType: "wicket" }),
      ];

      const fow = calculateFallOfWickets(balls);
      assert.deepEqual(fow, [
        { over: "0.2", ball: 2, score: 4, wickets: 1 },
        { over: "0.5", ball: 5, score: 11, wickets: 2 },
      ]);
    });
  });
});
