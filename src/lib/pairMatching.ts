/**
 * Pure mirror of the weekly binary matching rules. No database or wallet writes.
 * The first-pair qualification rule remains unchanged; weekly matching is capped
 * by PV volume. After a successful match, only the stronger side's remainder
 * carries forward. The weaker side's remainder is recorded as plus-out.
 * Equal remainders use LEFT as the deterministic carry-forward side.
 */
export type PlannedPair = {
  pairNumber: number;
  ratio: "2:1" | "1:1";
  left: number;
  right: number;
};

export function planPairs(
  leftPv: number,
  rightPv: number,
  priorPairs = 0,
  pairPv = 100,
  firstStrong = 2,
  firstWeak = 1,
  weeklyMatchedPv = 0,
  weeklyCeilingPv = 10_000,
) {
  if (![leftPv, rightPv, priorPairs, pairPv, firstStrong, firstWeak, weeklyMatchedPv, weeklyCeilingPv].every(Number.isFinite)
    || leftPv < 0 || rightPv < 0 || priorPairs < 0 || pairPv <= 0
    || weeklyMatchedPv < 0 || weeklyCeilingPv < 0
    || !Number.isInteger(priorPairs) || firstStrong < firstWeak || firstWeak <= 0
    || !Number.isInteger(firstStrong) || !Number.isInteger(firstWeak)) {
    throw new RangeError("PV and pair counts must be non-negative; pair PV and first-pair ratio must be positive");
  }

  const leftUnits = Math.floor(leftPv / pairPv);
  const rightUnits = Math.floor(rightPv / pairPv);
  const firstPairQualified = priorPairs > 0
    || (Math.max(leftUnits, rightUnits) >= firstStrong && Math.min(leftUnits, rightUnits) >= firstWeak);
  const availableCeilingPv = Math.max(weeklyCeilingPv - weeklyMatchedPv, 0);
  const ceilingPairs = Math.floor(availableCeilingPv / pairPv);
  const pairCount = firstPairQualified ? Math.min(leftUnits, rightUnits, ceilingPairs) : 0;
  const matchedSidePv = pairCount * pairPv;
  const remainingLeft = leftPv - matchedSidePv;
  const remainingRight = rightPv - matchedSidePv;

  // No matching yet: retain both legs so first-pair qualification can complete.
  // Once a pair is made (or the weekly ceiling is exhausted), only the stronger
  // remaining leg carries; ties deterministically carry LEFT.
  const ceilingExhausted = availableCeilingPv < pairPv;
  let carryForwardLeft = remainingLeft;
  let carryForwardRight = remainingRight;
  let plusOutLeft = 0;
  let plusOutRight = 0;
  if (pairCount > 0 || ceilingExhausted) {
    if (remainingLeft >= remainingRight) {
      carryForwardRight = 0;
      plusOutRight = remainingRight;
    } else {
      carryForwardLeft = 0;
      plusOutLeft = remainingLeft;
    }
  }

  const pairs: PlannedPair[] = Array.from({ length: pairCount }, (_, index) => ({
    pairNumber: priorPairs + index + 1,
    ratio: priorPairs + index === 0 ? (`${firstStrong}:${firstWeak}` as PlannedPair["ratio"]) : "1:1",
    left: pairPv,
    right: pairPv,
  }));
  return {
    pairs,
    firstPairQualified,
    remainingLeft,
    remainingRight,
    carryForwardLeft,
    carryForwardRight,
    plusOutLeft,
    plusOutRight,
    matchedPv: matchedSidePv,
    weeklyMatchedPvAfter: weeklyMatchedPv + matchedSidePv,
    weeklyCeilingPv,
  };
}

/** Audit numbering continues after highest stored record, even after counter resets. */
export function nextPairNumbers(priorPairs: number, highestStoredNumber: number, newPairs: number): number[] {
  if (![priorPairs, highestStoredNumber, newPairs].every(Number.isInteger)
    || priorPairs < 0 || highestStoredNumber < 0 || newPairs < 0) {
    throw new RangeError("Pair counts must be non-negative whole numbers");
  }
  const base = Math.max(priorPairs, highestStoredNumber);
  return Array.from({ length: newPairs }, (_, index) => base + index + 1);
}
