/**
 * Mirrors the equal-PV pairing plan inside public.process_pv_matching.
 * The first pair needs the qualifying 2:1 ratio; every pair consumes pairPv
 * from each leg. Carry-forward/Plus Out is resolved only after a real match.
 */
export type PlannedPair = {
  pairNumber: number;
  ratio: "2:1" | "1:1";
  left: number;
  right: number;
};

export const WEEKLY_MATCHING_PV_LIMIT = 10_000;

export function planPairs(
  leftPv: number,
  rightPv: number,
  priorPairs = 0,
  pairPv = 100,
  firstStrongUnits = 2,
  firstWeakUnits = 1,
) {
  if (![leftPv, rightPv, priorPairs, pairPv, firstStrongUnits, firstWeakUnits].every(Number.isFinite)
    || leftPv < 0 || rightPv < 0 || priorPairs < 0 || pairPv <= 0
    || firstStrongUnits <= 0 || firstWeakUnits <= 0) {
    throw new RangeError("PV values and prior pairs must be non-negative; pair PV and qualification units must be positive");
  }

  const leftUnits = Math.floor(leftPv / pairPv);
  const rightUnits = Math.floor(rightPv / pairPv);
  const qualified = priorPairs > 0
    || (Math.max(leftUnits, rightUnits) >= Math.max(firstStrongUnits, firstWeakUnits)
      && Math.min(leftUnits, rightUnits) >= Math.min(firstStrongUnits, firstWeakUnits));
  const pairCount = qualified ? Math.min(leftUnits, rightUnits) : 0;
  const pairs: PlannedPair[] = Array.from({ length: pairCount }, (_, index) => ({
    pairNumber: priorPairs + index + 1,
    ratio: priorPairs === 0 && index === 0 ? "2:1" : "1:1",
    left: pairPv,
    right: pairPv,
  }));

  return {
    pairs,
    remainingLeft: leftPv - pairCount * pairPv,
    remainingRight: rightPv - pairCount * pairPv,
  };
}

/** How many more pairs the India-week 10,000 matched-PV ceiling allows. */
export function weeklyPairAllowance(
  weeklyMatchedPv: number,
  pairPv = 100,
  weeklyLimit = WEEKLY_MATCHING_PV_LIMIT,
) {
  if (![weeklyMatchedPv, pairPv, weeklyLimit].every(Number.isFinite)
    || weeklyMatchedPv < 0 || pairPv <= 0 || weeklyLimit <= 0) {
    throw new RangeError("Weekly matched PV must be non-negative; pair PV and weekly limit must be positive");
  }
  return Math.floor(Math.max(weeklyLimit - weeklyMatchedPv, 0) / pairPv);
}

/**
 * After a successful match: carry only the stronger remainder and Plus Out the
 * weaker remainder. Equal remainders carry LEFT and Plus Out RIGHT.
 */
export function resolveCarryForward(remainingLeft: number, remainingRight: number) {
  if (![remainingLeft, remainingRight].every(Number.isFinite)
    || remainingLeft < 0 || remainingRight < 0) {
    throw new RangeError("Remaining PV must be non-negative");
  }

  if (remainingLeft >= remainingRight) {
    return {
      carryLeft: remainingLeft,
      carryRight: 0,
      plusOutLeft: 0,
      plusOutRight: remainingRight,
    };
  }
  return {
    carryLeft: 0,
    carryRight: remainingRight,
    plusOutLeft: remainingLeft,
    plusOutRight: 0,
  };
}

export type WeeklyPvCreditInput = {
  leftPv: number;
  rightPv: number;
  priorPairs?: number;
  pairPv?: number;
  weeklyMatchedPv?: number;
  weeklyLimit?: number;
  incomeCapPairs?: number;
  perPairIncome?: number;
};

/**
 * Test mirror of the proposed process_pv_matching credit flow. It performs no
 * writes. The income cap limits payable pairs only; it never reduces PV pairs
 * or causes Plus Out. Carried PV is included in leftPv/rightPv by the caller.
 */
export function planWeeklyPvCredit({
  leftPv,
  rightPv,
  priorPairs = 0,
  pairPv = 100,
  weeklyMatchedPv = 0,
  weeklyLimit = WEEKLY_MATCHING_PV_LIMIT,
  incomeCapPairs,
  perPairIncome = 500,
}: WeeklyPvCreditInput) {
  if (incomeCapPairs !== undefined && (!Number.isInteger(incomeCapPairs) || incomeCapPairs < 0)) {
    throw new RangeError("Income-cap pairs must be a non-negative whole number");
  }
  if (!Number.isFinite(perPairIncome) || perPairIncome < 0) {
    throw new RangeError("Per-pair income must be non-negative");
  }

  const planned = planPairs(leftPv, rightPv, priorPairs, pairPv);
  const allowance = weeklyPairAllowance(weeklyMatchedPv, pairPv, weeklyLimit);
  const matchedPairs = Math.min(planned.pairs.length, allowance);
  const payablePairs = Math.min(matchedPairs, incomeCapPairs ?? matchedPairs);
  const remainingLeft = leftPv - matchedPairs * pairPv;
  const remainingRight = rightPv - matchedPairs * pairPv;
  const outcome = matchedPairs > 0
    ? resolveCarryForward(remainingLeft, remainingRight)
    : { carryLeft: leftPv, carryRight: rightPv, plusOutLeft: 0, plusOutRight: 0 };

  return {
    matchedPairs,
    payablePairs,
    incomeCappedPairs: matchedPairs - payablePairs,
    matchedPv: matchedPairs * pairPv,
    gross: payablePairs * perPairIncome,
    remainingLeft,
    remainingRight,
    ...outcome,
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
