/**
 * Pure mirror of public.plan_pv_pairs. No database or wallet writes.
 * First pair: 2:1 qualification (200 PV vs 100 PV at 100 PV per pair).
 * Later pairs: 1:1, consuming 100 PV from each leg; unmatched PV carries.
 */
export type PlannedPair = {
  pairNumber: number;
  ratio: "2:1" | "1:1";
  left: number;
  right: number;
};

export function planPairs(leftPv: number, rightPv: number, priorPairs = 0, pairPv = 100, firstStrong = 2, firstWeak = 1) {
  if (![leftPv, rightPv, priorPairs, pairPv, firstStrong, firstWeak].every(Number.isFinite)
    || leftPv < 0 || rightPv < 0 || priorPairs < 0 || pairPv <= 0
    || !Number.isInteger(priorPairs) || firstStrong < firstWeak || firstWeak <= 0
    || !Number.isInteger(firstStrong) || !Number.isInteger(firstWeak)) {
    throw new RangeError("PV and pair counts must be non-negative; pair PV and first-pair ratio must be positive");
  }
  const leftUnits = Math.floor(leftPv / pairPv);
  const rightUnits = Math.floor(rightPv / pairPv);
  const firstPairQualified = priorPairs > 0
    || (Math.max(leftUnits, rightUnits) >= firstStrong && Math.min(leftUnits, rightUnits) >= firstWeak);
  const pairCount = firstPairQualified ? Math.min(leftUnits, rightUnits) : 0;
  const pairs: PlannedPair[] = Array.from({ length: pairCount }, (_, index) => ({
    pairNumber: priorPairs + index + 1,
    ratio: priorPairs + index === 0 ? (`${firstStrong}:${firstWeak}` as PlannedPair["ratio"]) : "1:1",
    left: pairPv,
    right: pairPv,
  }));
  return {
    pairs,
    firstPairQualified,
    remainingLeft: leftPv - pairCount * pairPv,
    remainingRight: rightPv - pairCount * pairPv,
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
