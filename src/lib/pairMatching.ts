/**
 * Mirrors the equal-PV pairing plan inside public.process_pv_matching.
 * Every pair consumes pairPv from each leg; all unmatched PV carries forward.
 */
export type PlannedPair = {
  pairNumber: number;
  ratio: "1:1";
  left: number;
  right: number;
};

export function planPairs(
  leftPv: number,
  rightPv: number,
  priorPairs = 0,
  pairPv = 50,
) {
  if (![leftPv, rightPv, priorPairs, pairPv].every(Number.isFinite)
    || leftPv < 0 || rightPv < 0 || priorPairs < 0 || pairPv <= 0) {
    throw new RangeError("PV values and prior pairs must be non-negative; pair PV must be positive");
  }

  const pairCount = Math.floor(Math.min(leftPv, rightPv) / pairPv);
  const pairs: PlannedPair[] = Array.from({ length: pairCount }, (_, index) => ({
    pairNumber: priorPairs + index + 1,
    ratio: "1:1",
    left: pairPv,
    right: pairPv,
  }));

  return {
    pairs,
    remainingLeft: leftPv - pairCount * pairPv,
    remainingRight: rightPv - pairCount * pairPv,
  };
}

/**
 * Mirrors how process_pv_matching numbers new pair_match_records rows.
 * Numbers continue after the highest pair already stored for the member, never
 * from the pair counter alone: a business reset zeroes the counter but keeps the
 * stored records, and reusing a stored number breaks the unique rule
 * (member_id, pair_number) and fails the whole registration.
 */
export function nextPairNumbers(priorPairs: number, highestStoredNumber: number, newPairs: number): number[] {
  if (![priorPairs, highestStoredNumber, newPairs].every(Number.isInteger)
    || priorPairs < 0 || highestStoredNumber < 0 || newPairs < 0) {
    throw new RangeError("Pair counts must be non-negative whole numbers");
  }
  const base = Math.max(priorPairs, highestStoredNumber);
  return Array.from({ length: newPairs }, (_, index) => base + index + 1);
}
