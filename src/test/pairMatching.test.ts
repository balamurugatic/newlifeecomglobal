import { describe, expect, it } from "vitest";
import { planPairs } from "@/lib/pairMatching";

describe("equal-PV pair matching with first-pair qualification", () => {
  it("does not create a first pair from 100 left / 100 right and does not Plus Out", () => {
    const result = planPairs(100, 100);

    expect(result.pairs).toEqual([]);
    expect(result.remainingLeft).toBe(100);
    expect(result.remainingRight).toBe(100);
  });

  it("creates the first pair at 200 left / 100 right and consumes 100 per leg", () => {
    const result = planPairs(200, 100);

    expect(result.pairs).toEqual([
      { pairNumber: 1, ratio: "2:1", left: 100, right: 100 },
    ]);
    expect(result.remainingLeft).toBe(100);
    expect(result.remainingRight).toBe(0);
  });

  it("accepts the reverse first-pair orientation without unequal consumption", () => {
    const result = planPairs(100, 200);

    expect(result.pairs).toEqual([
      { pairNumber: 1, ratio: "2:1", left: 100, right: 100 },
    ]);
    expect(result.remainingLeft).toBe(0);
    expect(result.remainingRight).toBe(100);
  });

  it("uses 100 + 100 for every subsequent pair", () => {
    const result = planPairs(300, 250, 1);

    expect(result.pairs).toHaveLength(2);
    expect(result.pairs.every((pair) => pair.ratio === "1:1" && pair.left === 100 && pair.right === 100)).toBe(true);
    expect(result.remainingLeft).toBe(100);
    expect(result.remainingRight).toBe(50);
  });
});
