// MRP-only package pricing. MRP is GST-inclusive (Indian MRP rule).
// Mirrors public.package_item_compute_line / recalc_package_totals in the database —
// keep both in sync so displayed totals always match stored totals.

export const round2 = (n: number) => Math.round(n * 100) / 100;

export type PricedItem = {
  quantity: number;
  unit_mrp: number;
  unit_pv: number;
  gst_percent: number;
};

export function computeLine(unitMrp: number, quantity: number, gstPercent: number) {
  const lineTotal = round2((unitMrp || 0) * (quantity || 0));
  const gstAmount = round2((lineTotal * (gstPercent || 0)) / (100 + (gstPercent || 0)));
  return { lineTotal, gstAmount };
}

export function computePackageTotals(items: PricedItem[]) {
  let mrp = 0;
  let pv = 0;
  let gst = 0;
  for (const it of items) {
    const { lineTotal, gstAmount } = computeLine(it.unit_mrp, it.quantity, it.gst_percent);
    mrp += lineTotal;
    gst += gstAmount;
    pv += (it.unit_pv || 0) * (it.quantity || 0);
  }
  // Grand total = total MRP (GST already included in MRP).
  return { mrp: round2(mrp), pv: round2(pv), gst: round2(gst), grandTotal: round2(mrp) };
}
