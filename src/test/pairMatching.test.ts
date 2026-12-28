import { describe, expect, it } from "vitest";
import { nextPairNumbers, planPairs } from "@/lib/pairMatching";

describe("weekly binary pair matching and asymmetric carry-forward", () => {
  it("qualifies the first pair only at 200 PV versus 100 PV", () => {
    const result = planPairs(200, 100);
    expect(result.pairs).toEqual([{ pairNumber: 1, ratio: "2:1", left: 100, right: 100 }]);
    expect(result.firstPairQualified).toBe(true);
    expect(result.carryForwardLeft).toBe(100);
    expect(result.carryForwardRight).toBe(0);
    expect(result.plusOutRight).toBe(0);
  });
  it("does not qualify a first pair with only 100 PV on each leg and retains both until qualification", () => {
    const result = planPairs(100, 100);
    expect(result.pairs).toHaveLength(0);
    expect(result.firstPairQualified).toBe(false);
    expect(result.carryForwardLeft).toBe(100);
    expect(result.carryForwardRight).toBe(100);
  });
  it("caps a week at 10,000 PV and carries only the stronger side remainder", () => {
    const result = planPairs(100_000, 20_000, 1, 100, 2, 1, 0, 10_000);
    expect(result.pairs).toHaveLength(100);
    expect(result.matchedPv).toBe(10_000);
    expect(result.carryForwardLeft).toBe(90_000);
    expect(result.carryForwardRight).toBe(0);
    expect(result.plusOutRight).toBe(10_000);
    expect(result.weeklyMatchedPvAfter).toBe(10_000);
  });
  it("applies the same rule when RIGHT is the stronger side", () => {
    const result = planPairs(20_000, 100_000, 1, 100, 2, 1, 0, 10_000);
    expect(result.pairs).toHaveLength(100);
    expect(result.carryForwardLeft).toBe(0);
    expect(result.carryForwardRight).toBe(90_000);
    expect(result.plusOutLeft).toBe(10_000);
  });
  it("uses LEFT as the deterministic carry-forward side when remainders are equal", () => {
    const result = planPairs(100_000, 100_000, 1, 100, 2, 1, 0, 10_000);
    expect(result.carryForwardLeft).toBe(90_000);
    expect(result.carryForwardRight).toBe(0);
    expect(result.plusOutRight).toBe(90_000);
  });
  it("does not exceed the weekly ceiling across multiple matching events", () => {
    const result = planPairs(50_000, 50_000, 1, 100, 2, 1, 9_500, 10_000);
    expect(result.pairs).toHaveLength(5);
    expect(result.weeklyMatchedPvAfter).toBe(10_000);
  });
  it("does not create pairs after the weekly ceiling is exhausted", () => {
    const result = planPairs(50_000, 40_000, 1, 100, 2, 1, 10_000, 10_000);
    expect(result.pairs).toHaveLength(0);
    expect(result.carryForwardLeft).toBe(50_000);
    expect(result.carryForwardRight).toBe(0);
    expect(result.plusOutRight).toBe(40_000);
  });
  it("matches later pairs 1:1 after first-pair qualification", () => {
    const result = planPairs(100, 200, 1);
    expect(result.pairs).toEqual([{ pairNumber: 2, ratio: "1:1", left: 100, right: 100 }]);
    expect(result.carryForwardLeft).toBe(0);
    expect(result.carryForwardRight).toBe(100);
  });
  it("rejects invalid PV, pair sizes, ratios, and weekly limits", () => {
    expect(() => planPairs(-1, 100)).toThrow(RangeError);
    expect(() => planPairs(100, 100, 0, 0)).toThrow(RangeError);
    expect(() => planPairs(100, 100, 0, 100, 1, 2)).toThrow(RangeError);
    expect(() => planPairs(100, 100, 0, 100, 2, 1, -1)).toThrow(RangeError);
  });
});
describe("pair audit numbering", () => {
  it("continues after highest stored audit record after a counter reset", () => {
    expect(nextPairNumbers(0, 7, 2)).toEqual([8, 9]);
  });
  it("uses the larger of member counter and stored sequence", () => {
    expect(nextPairNumbers(9, 7, 2)).toEqual([10, 11]);
  });
  it("rejects negative or fractional pair counts", () => {
    expect(() => nextPairNumbers(-1, 0, 1)).toThrow(RangeError);
    expect(() => nextPairNumbers(0, 1.5, 1)).toThrow(RangeError);
  });
});
