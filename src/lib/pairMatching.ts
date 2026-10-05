/**
 * Mirrors the pairing plan inside public.process_pv_matching.
 * First pair (only when the member has never matched) uses firstRatio (default 2:1,
 * stronger leg supplies the bigger side). All later pairs use nextRatio (default 1:1).
 */
export type Ratio = [number, number];
export type PlannedPair = { pairNumber: number; ratio: string; left: number; right: number };

export function planPairs(
  leftUnits: number,
  rightUnits: number,
  priorPairs = 0,
  firstRatio: Ratio = [2, 1],
  nextRatio: Ratio = [1, 1],
) {
  const pairs: PlannedPair[] = [];
  let ul = 0, ur = 0;
  const push = (l: number, r: number, ratio: Ratio) => {
    pairs.push({ pairNumber: priorPairs + pairs.length + 1, ratio: `${ratio[0]}:${ratio[1]}`, left: l, right: r });
    ul += l; ur += r;
  };
  if (priorPairs === 0) {
    const [big, small] = firstRatio;
    if (leftUnits >= rightUnits && leftUnits >= big && rightUnits >= small) push(big, small, firstRatio);
    else if (rightUnits > leftUnits && rightUnits >= big && leftUnits >= small) push(small, big, firstRatio);
  }
  if (priorPairs > 0 || pairs.length === 1) {
    const [big, small] = nextRatio;
    for (;;) {
      const l = leftUnits - ul, r = rightUnits - ur;
      if (l >= r) { if (l < big || r < small) break; push(big, small, nextRatio); }
      else { if (r < big || l < small) break; push(small, big, nextRatio); }
    }
  }
  return { pairs, remainingLeft: leftUnits - ul, remainingRight: rightUnits - ur };
}
