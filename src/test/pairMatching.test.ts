import { describe, it, expect } from "vitest";
import { planPairs } from "@/lib/pairMatching";

describe("first pair 2:1, then 1:1", () => {
  it("TC1 L2 R1", () => {
    const r = planPairs(2, 1);
    expect(r.pairs).toEqual([{ pairNumber: 1, ratio: "2:1", left: 2, right: 1 }]);
  });
  it("TC2 L1 R2", () => {
    const r = planPairs(1, 2);
    expect(r.pairs).toEqual([{ pairNumber: 1, ratio: "2:1", left: 1, right: 2 }]);
  });
  it("TC3 L4 R3 -> 3 pairs", () => {
    const r = planPairs(4, 3);
    expect(r.pairs.map(p => p.ratio)).toEqual(["2:1", "1:1", "1:1"]);
    expect([r.remainingLeft, r.remainingRight]).toEqual([0, 0]);
  });
  it("TC4 L5 R2 -> 2 pairs, L2 R0 left", () => {
    const r = planPairs(5, 2);
    expect(r.pairs.length).toBe(2);
    expect([r.remainingLeft, r.remainingRight]).toEqual([2, 0]);
  });
  it("TC5 L10 R10 -> only first is 2:1", () => {
    const r = planPairs(10, 10);
    expect(r.pairs[0].ratio).toBe("2:1");
    expect(r.pairs.slice(1).every(p => p.ratio === "1:1")).toBe(true);
    expect(r.pairs.length).toBe(9);
  });
  it("1:1 alone never forms the first pair", () => {
    expect(planPairs(1, 1).pairs.length).toBe(0);
  });
  it("members with earlier pairs continue 1:1", () => {
    const r = planPairs(1, 1, 3);
    expect(r.pairs).toEqual([{ pairNumber: 4, ratio: "1:1", left: 1, right: 1 }]);
  });
});
