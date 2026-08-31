/**
 * Single source of truth for pair-matching commission deductions.
 * Mirrors the database function public.process_pv_matching exactly:
 *   Admin, TDS and Repurchase are each a percentage of the SAME gross amount.
 *   Net = Gross - Admin - TDS - Repurchase   (no other fee or multiplier)
 */
export type DeductionPercents = {
  adminPercent: number;
  tdsPercent: number;
  repurchasePercent: number;
};

export type CommissionBreakdown = {
  gross: number;
  admin: number;
  tds: number;
  repurchase: number;
  totalDeduction: number;
  net: number;
};

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const DEFAULT_DEDUCTIONS: DeductionPercents = {
  adminPercent: 5,
  tdsPercent: 2,
  repurchasePercent: 3,
};

export function computeCommission(
  gross: number,
  p: DeductionPercents = DEFAULT_DEDUCTIONS,
): CommissionBreakdown {
  const g = Number(gross) || 0;
  const admin = round2((g * (Number(p.adminPercent) || 0)) / 100);
  const tds = round2((g * (Number(p.tdsPercent) || 0)) / 100);
  const repurchase = round2((g * (Number(p.repurchasePercent) || 0)) / 100);
  const totalDeduction = round2(admin + tds + repurchase);
  return {
    gross: round2(g),
    admin,
    tds,
    repurchase,
    totalDeduction,
    net: Math.max(round2(g - admin - tds - repurchase), 0),
  };
}
