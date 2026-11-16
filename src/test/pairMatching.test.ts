import { describe, expect, it } from "vitest";
import { planPairs } from "@/lib/pairMatching";

describe("equal-PV pair matching with carry-forward", () => {
  it("100 left / 50 right makes one pair and carries 50 left", () => {
    const result = planPairs(100, 50);

    expect(result.pairs).toEqual([
      { pairNumber: 1, ratio: "1:1", left: 50, right: 50 },
    ]);
    expect(result.remainingLeft).toBe(50);
    expect(result.remainingRight).toBe(0);
  });

  it("200 left / 100 right makes two pairs and preserves 100 unmatched left PV", () => {
    const result = planPairs(200, 100);

    expect(result.pairs).toHaveLength(2);
    expect(result.pairs.every((pair) => pair.left === 50 && pair.right === 50)).toBe(true);
    expect(result.remainingLeft).toBe(100);
    expect(result.remainingRight).toBe(0);
  });

  it("150 left / 100 right makes two pairs and carries 50 left", () => {
    const result = planPairs(150, 100);

    expect(result.pairs).toHaveLength(2);
    expect(result.remainingLeft).toBe(50);
    expect(result.remainingRight).toBe(0);
  });

  it("allows an equal-PV first pair instead of requiring 2:1", () => {
    const result = planPairs(50, 50);

    expect(result.pairs).toEqual([
      { pairNumber: 1, ratio: "1:1", left: 50, right: 50 },
    ]);
  });

  it("keeps carried PV available for the next matching cycle", () => {
    const firstCycle = planPairs(100, 50);
    const nextCycle = planPairs(
      firstCycle.remainingLeft,
      firstCycle.remainingRight + 50,
      firstCycle.pairs.length,
    );

    expect(nextCycle.pairs).toEqual([
      { pairNumber: 2, ratio: "1:1", left: 50, right: 50 },
    ]);
    expect(nextCycle.remainingLeft).toBe(0);
    expect(nextCycle.remainingRight).toBe(0);
  });

  it("never deducts unequal PV when the right leg is stronger", () => {
    const result = planPairs(50, 100);

    expect(result.pairs[0]).toEqual({ pairNumber: 1, ratio: "1:1", left: 50, right: 50 });
    expect(result.remainingLeft).toBe(0);
    expect(result.remainingRight).toBe(50);
  });
});
