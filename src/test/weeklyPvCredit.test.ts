import { describe, expect, it } from "vitest";
import { resolveCarryForward, weeklyPairAllowance, WEEKLY_MATCHING_PV_LIMIT } from "@/lib/pairMatching";

describe("weekly PV credit ceiling", () => {
  it("allows 100 pairs of 100 PV from a fresh India calendar week", () => {
    expect(WEEKLY_MATCHING_PV_LIMIT).toBe(10_000);
    expect(weeklyPairAllowance(0)).toBe(100);
  });

  it("subtracts PV already matched in the same member week", () => {
    expect(weeklyPairAllowance(5_000)).toBe(50);
    expect(weeklyPairAllowance(9_900)).toBe(1);
  });

  it("never exceeds the ceiling or returns a negative allowance", () => {
    expect(weeklyPairAllowance(10_000)).toBe(0);
    expect(weeklyPairAllowance(12_000)).toBe(0);
  });

  it("floors a partial final pair instead of exceeding 10,000 PV", () => {
    expect(weeklyPairAllowance(0, 30)).toBe(333);
    expect(333 * 30).toBeLessThanOrEqual(10_000);
  });
});

describe("post-match carry-forward and Plus Out", () => {
  it("carries the stronger LEFT remainder and Plus Out the RIGHT remainder", () => {
    expect(resolveCarryForward(175, 25)).toEqual({
      carryLeft: 175, carryRight: 0, plusOutLeft: 0, plusOutRight: 25,
    });
  });

  it("carries the stronger RIGHT remainder and Plus Out the LEFT remainder", () => {
    expect(resolveCarryForward(25, 175)).toEqual({
      carryLeft: 0, carryRight: 175, plusOutLeft: 25, plusOutRight: 0,
    });
  });

  it("carries LEFT and Plus Out RIGHT when unmatched PV is equal", () => {
    expect(resolveCarryForward(75, 75)).toEqual({
      carryLeft: 75, carryRight: 0, plusOutLeft: 0, plusOutRight: 75,
    });
  });

  it("does not invent Plus Out when both remainders are zero", () => {
    expect(resolveCarryForward(0, 0)).toEqual({
      carryLeft: 0, carryRight: 0, plusOutLeft: 0, plusOutRight: 0,
    });
  });
});

describe("India-week rollover", () => {
  it("resets the weekly allowance without expiring carried PV", () => {
    const carried = resolveCarryForward(150, 50);
    const newWeekAllowance = weeklyPairAllowance(0);

    expect(carried.carryLeft).toBe(150);
    expect(carried.plusOutRight).toBe(50);
    expect(newWeekAllowance).toBe(100);
  });
});

describe("complete proposed PV credit plan", () => {
  it("keeps 100 + 100 PV pending when the first pair is not qualified", async () => {
    const { planWeeklyPvCredit } = await import("@/lib/pairMatching");
    const result = planWeeklyPvCredit({ leftPv: 100, rightPv: 100 });

    expect(result.matchedPairs).toBe(0);
    expect(result.carryLeft).toBe(100);
    expect(result.carryRight).toBe(100);
    expect(result.plusOutLeft).toBe(0);
    expect(result.plusOutRight).toBe(0);
  });

  it("matches the qualified first pair and carries only the stronger remainder", async () => {
    const { planWeeklyPvCredit } = await import("@/lib/pairMatching");
    const result = planWeeklyPvCredit({ leftPv: 250, rightPv: 100 });

    expect(result.matchedPairs).toBe(1);
    expect(result.payablePairs).toBe(1);
    expect(result.matchedPv).toBe(100);
    expect(result.gross).toBe(500);
    expect(result.carryLeft).toBe(150);
    expect(result.carryRight).toBe(0);
    expect(result.plusOutRight).toBe(0);
  });

  it("enforces the 10,000 PV weekly ceiling before income calculation", async () => {
    const { planWeeklyPvCredit } = await import("@/lib/pairMatching");
    const result = planWeeklyPvCredit({
      leftPv: 20_000, rightPv: 20_000, priorPairs: 1, weeklyMatchedPv: 9_900,
    });

    expect(result.matchedPairs).toBe(1);
    expect(result.matchedPv).toBe(100);
    expect(9_900 + result.matchedPv).toBe(10_000);
  });

  it("retains all PV when the weekly ceiling is already reached", async () => {
    const { planWeeklyPvCredit } = await import("@/lib/pairMatching");
    const result = planWeeklyPvCredit({
      leftPv: 500, rightPv: 400, priorPairs: 1, weeklyMatchedPv: 10_000,
    });

    expect(result.matchedPairs).toBe(0);
    expect(result.carryLeft).toBe(500);
    expect(result.carryRight).toBe(400);
    expect(result.plusOutLeft).toBe(0);
    expect(result.plusOutRight).toBe(0);
  });

  it("caps payment only: income capping does not reduce PV pairs or cause Plus Out", async () => {
    const { planWeeklyPvCredit } = await import("@/lib/pairMatching");
    const result = planWeeklyPvCredit({
      leftPv: 2_000, rightPv: 1_000, priorPairs: 1, incomeCapPairs: 4,
    });

    expect(result.matchedPairs).toBe(10);
    expect(result.payablePairs).toBe(4);
    expect(result.incomeCappedPairs).toBe(6);
    expect(result.matchedPv).toBe(1_000);
    expect(result.gross).toBe(2_000);
    expect(result.carryLeft).toBe(1_000);
    expect(result.carryRight).toBe(0);
    expect(result.plusOutLeft).toBe(0);
    expect(result.plusOutRight).toBe(0);
  });

  it("carries LEFT and Plus Out RIGHT for an equal post-match remainder", async () => {
    const { planWeeklyPvCredit } = await import("@/lib/pairMatching");
    const result = planWeeklyPvCredit({ leftPv: 250, rightPv: 250, priorPairs: 1 });

    expect(result.matchedPairs).toBe(2);
    expect(result.carryLeft).toBe(50);
    expect(result.carryRight).toBe(0);
    expect(result.plusOutRight).toBe(50);
  });
});
