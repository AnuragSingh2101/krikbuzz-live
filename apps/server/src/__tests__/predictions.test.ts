import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculatePoints,
  countLegalBalls,
  isOverComplete,
  mapRunsToBucket,
  sumOverRuns,
} from "../utils/predictions.js";

describe("prediction rules & scoring", () => {
  describe("mapRunsToBucket", () => {
    it("maps 0-5 to '0-5', 6-10 to '6-10', and 11+ to '11+'", () => {
      assert.equal(mapRunsToBucket(0), "0-5");
      assert.equal(mapRunsToBucket(5), "0-5");
      assert.equal(mapRunsToBucket(6), "6-10");
      assert.equal(mapRunsToBucket(10), "6-10");
      assert.equal(mapRunsToBucket(11), "11+");
      assert.equal(mapRunsToBucket(24), "11+");
    });
  });

  describe("calculatePoints", () => {
    it("awards 10 points for exact bucket match", () => {
      assert.equal(calculatePoints("0-5", "0-5"), 10);
      assert.equal(calculatePoints("6-10", "6-10"), 10);
      assert.equal(calculatePoints("11+", "11+"), 10);
    });

    it("awards 3 points for adjacent bucket match", () => {
      assert.equal(calculatePoints("0-5", "6-10"), 3);
      assert.equal(calculatePoints("6-10", "0-5"), 3);
      assert.equal(calculatePoints("6-10", "11+"), 3);
      assert.equal(calculatePoints("11+", "6-10"), 3);
    });

    it("awards 0 points for non-adjacent bucket match", () => {
      assert.equal(calculatePoints("0-5", "11+"), 0);
      assert.equal(calculatePoints("11+", "0-5"), 0);
    });
  });

  describe("over completion & runs calculation", () => {
    it("sums ball.runs without double-counting extras", () => {
      const runs = sumOverRuns([
        { runs: 1 }, // wide
        { runs: 2 }, // no-ball
        { runs: 4 },
        { runs: 0 },
        { runs: 1 },
      ]);
      assert.equal(runs, 8);
    });

    it("completes over only after 6 legal deliveries even with wides/no-balls", () => {
      const balls = [
        { runs: 1, legalDelivery: false, eventType: "wide" },
        { runs: 1, legalDelivery: false, eventType: "no-ball" },
        { runs: 0, legalDelivery: true, eventType: "dot" },
        { runs: 4, legalDelivery: true, eventType: "four" },
        { runs: 1, legalDelivery: true, eventType: "single" },
        { runs: 0, legalDelivery: true, eventType: "dot" },
        { runs: 2, legalDelivery: true, eventType: "double" },
      ];
      assert.equal(countLegalBalls(balls), 5);
      assert.equal(isOverComplete(balls, false), false);

      const completed = [...balls, { runs: 1, legalDelivery: true, eventType: "single" }];
      assert.equal(countLegalBalls(completed), 6);
      assert.equal(isOverComplete(completed, false), true);
    });

    it("handles innings ending early before 6 legal balls", () => {
      const balls = [
        { runs: 0, legalDelivery: true, eventType: "dot" },
        { runs: 0, legalDelivery: true, eventType: "wicket" },
      ];
      assert.equal(isOverComplete(balls, false), false);
      assert.equal(isOverComplete(balls, true), true);
    });
  });
});
