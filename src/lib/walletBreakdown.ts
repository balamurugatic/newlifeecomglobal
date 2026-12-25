/**
 * My Wallet shows pair commission exactly as it was posted by the matcher
 * (process_pv_matching): Admin charge and TDS are taken once, at credit time.
 * The wallet never applies a further percentage to the credited amount.
 */
export type PostedCommission = {
  gross_commission?: number | string | null;
  admin_charge?: number | string | null;
  tds?: number | string | null;
  net_commission?: number | string | null;
};

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export function postedCommissionSummary(posted: PostedCommission | null | undefined) {
  return {
    gross: num(posted?.gross_commission),
    admin: num(posted?.admin_charge),
    tds: num(posted?.tds),
    net: num(posted?.net_commission),
  };
}
