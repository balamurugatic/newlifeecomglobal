import { describe, expect, it } from "vitest";
import { nextPairNumbers, planPairs } from "@/lib/pairMatching";

describe("binary pair qualification and carry-forward", () => {
  it("qualifies the first pair only at 200 PV versus 100 PV", () => {
    const result = planPairs(200, 100);
    expect(result.pairs).toEqual([{ pairNumber: 1, ratio: "2:1", left: 100, right: 100 }]);
    expect(result.firstPairQualified).toBe(true);
    expect(result.remainingLeft).toBe(100);
    expect(result.remainingRight).toBe(0);
  });
  it("does not qualify a first pair with only 100 PV on each leg", () => {
    const result = planPairs(100, 100);
    expect(result.pairs).toHaveLength(0);
    expect(result.firstPairQualified).toBe(false);
    expect(result.remainingLeft).toBe(100);
    expect(result.remainingRight).toBe(100);
  });
  it("qualifies the first pair and then matches subsequent pairs 1:1", () => {
    const result = planPairs(300, 200);
    expect(result.pairs).toEqual([
      { pairNumber: 1, ratio: "2:1", left: 100, right: 100 },
      { pairNumber: 2, ratio: "1:1", left: 100, right: 100 },
    ]);
    expect(result.remainingLeft).toBe(100);
    expect(result.remainingRight).toBe(0);
  });
  it("matches later pairs 1:1 after first-pair qualification", () => {
    const result = planPairs(100, 200, 1);
    expect(result.pairs).toEqual([{ pairNumber: 2, ratio: "1:1", left: 100, right: 100 }]);
    expect(result.remainingLeft).toBe(0);
    expect(result.remainingRight).toBe(100);
  });
  it("preserves unmatched PV when one leg is stronger", () => {
    const result = planPairs(500, 100);
    expect(result.pairs).toHaveLength(1);
    expect(result.remainingLeft).toBe(400);
    expect(result.remainingRight).toBe(0);
  });
  it("rejects invalid PV, pair sizes, and ratios", () => {
    expect(() => planPairs(-1, 100)).toThrow(RangeError);
    expect(() => planPairs(100, 100, 0, 0)).toThrow(RangeError);
    expect(() => planPairs(100, 100, 0, 100, 1, 2)).toThrow(RangeError);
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
