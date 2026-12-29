import { supabase } from "@/integrations/supabase/client";

// Weekly Income Voucher: figures come from get_weekly_voucher, which only reads what is already posted.
// `matched` is null while the database does not report it yet (see scripts/sql/weekly_voucher_sun_sat_review.sql).
export type PvLeg = { actual: number; matched: number | null; cf: number };
export type PvStatement = { left: PvLeg; right: PvLeg };
export type VoucherIncome = {
  brought_forward: number; pair_matching: number; pairs: number; direct_referral: number; other_bonuses: number;
  admin_charges: number; tds: number; other_deductions: number; advance: number;
};
export type VoucherData = {
  voucher_no: string; voucher_date: string;
  member: { code: string; name: string; address: string | null };
  week: { number: number; year: number; tag: string; start: string; end: string };
  rates: { admin: number; tds: number };
  placement: PvStatement; income: VoucherIncome;
};
export type VoucherLine = { label: string; amount: number; kind: "add" | "less" | "total" };

const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (s: string) => new Date(`${s}T00:00:00Z`);

export const isIsoDate = (s: string | null | undefined): s is string =>
  !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(utc(s).getTime());

const addDays = (s: string, n: number) => { const d = utc(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };

/** First Sunday of the Sunday-to-Saturday business cycle. Earlier weeks keep their Monday-to-Sunday periods. */
export const SUNDAY_CYCLE_START = "2027-01-03";
/** One-time short week that closes the old cycle: Monday 28 Dec 2026 to Saturday 2 Jan 2027. */
const TRANSITION_WEEK = { start: "2026-12-28", end: "2027-01-02" };

/** Business week (India dates) that contains the given YYYY-MM-DD date. */
export function weekRangeOf(date: string): { start: string; end: string } {
  const day = utc(date).getUTCDay();
  if (date >= SUNDAY_CYCLE_START) { const start = addDays(date, -day); return { start, end: addDays(start, 6) }; }
  const start = addDays(date, -((day + 6) % 7));
  return start === TRANSITION_WEEK.start ? { ...TRANSITION_WEEK } : { start, end: addDays(start, 6) };
}
export const weekStartOf = (date: string) => weekRangeOf(date).start;
export function shiftWeek(weekStart: string, weeks: number): string {
  let r = weekRangeOf(weekStart);
  for (let i = 0; i < Math.abs(weeks); i++) r = weekRangeOf(addDays(weeks > 0 ? r.end : r.start, weeks > 0 ? 1 : -1));
  return r.start;
}
/** Business week containing a local date, as local Date objects (end is exclusive); offset moves whole weeks. */
export function businessWeekBounds(now = new Date(), offset = 0): { start: Date; end: Date } {
  const p = (n: number) => String(n).padStart(2, "0");
  let r = weekRangeOf(`${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`);
  if (offset) r = weekRangeOf(shiftWeek(r.start, offset));
  const local = (s: string, add = 0) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d + add); };
  return { start: local(r.start), end: local(r.end, 1) };
}
/** Current business week, India time. */
export const currentWeekStart = (now = new Date()) => weekStartOf(iso(new Date(now.getTime() + 5.5 * 3600 * 1000)));

export const fmtVoucherDate = (s: string) => { const [y, m, d] = String(s).slice(0, 10).split("-"); return `${d}/${m}/${y}`; };
export const fmtPv = (n: number | null) => n == null ? "—" : (Number(n) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const fmtMoney = (n: number) =>
  (Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Gross, deductions and net payable. Deductions are the posted ones only: nothing is deducted again here. */
export function summarizeVoucher(i: VoucherIncome) {
  const gross = round2(i.pair_matching + i.direct_referral + i.other_bonuses);
  const deductions = round2(i.admin_charges + i.tds + i.other_deductions);
  const netPayable = Math.max(0, round2(gross - deductions - i.advance));
  return { gross, deductions, netPayable };
}

const pct = (n: number) => (n > 0 ? ` (${n}%)` : "");
export function voucherLines(v: VoucherData): VoucherLine[] {
  const i = v.income; const s = summarizeVoucher(i);
  return [
    { label: "Brought Forward", amount: 0, kind: "add" },
    { label: "Pair Matching Income", amount: i.pair_matching, kind: "add" },
    { label: "Direct Referral Income", amount: i.direct_referral, kind: "add" },
    { label: "Other Eligible Bonuses", amount: i.other_bonuses, kind: "add" },
    { label: "Gross Income", amount: s.gross, kind: "total" },
    { label: `Admin Charges${pct(v.rates.admin)}`, amount: i.admin_charges, kind: "less" },
    { label: `TDS${pct(v.rates.tds)}`, amount: i.tds, kind: "less" },
    ...(i.other_deductions > 0 ? [{ label: "Other Deductions", amount: i.other_deductions, kind: "less" as const }] : []),
    { label: "Advance Deduction", amount: i.advance, kind: "less" },
  ];
}

const leg = (l: any): PvLeg => ({
  actual: Number(l?.actual ?? l?.current) || 0,
  matched: l?.matched == null ? null : Number(l.matched) || 0,
  cf: Number(l?.cf) || 0,
});
const statement = (s: any): PvStatement => ({ left: leg(s?.left), right: leg(s?.right) });

export function normalizeVoucher(d: any): VoucherData {
  const n = (k: string) => Number(d?.income?.[k]) || 0;
  return {
    voucher_no: String(d.voucher_no), voucher_date: String(d.voucher_date),
    member: { code: String(d.member?.code || ""), name: String(d.member?.name || "Member"),
      address: d.member?.address == null ? null : String(d.member.address).trim() },
    week: { number: Number(d.week?.number) || 0, year: Number(d.week?.year) || 0, tag: String(d.week?.tag || ""),
      start: String(d.week?.start), end: String(d.week?.end) },
    rates: { admin: Number(d.rates?.admin) || 0, tds: Number(d.rates?.tds) || 0 },
    placement: statement(d.placement),
    income: { brought_forward: 0, pair_matching: n("pair_matching"), pairs: n("pairs"),
      direct_referral: n("direct_referral"), other_bonuses: n("other_bonuses"), admin_charges: n("admin_charges"),
      tds: n("tds"), other_deductions: n("other_deductions"), advance: n("advance") },
  };
}

/** True when the voucher covers exactly the requested business week and carries the new fields. */
export function isCurrentFormat(v: VoucherData, weekStart: string): boolean {
  const r = weekRangeOf(weekStart);
  return v.week.start === r.start && v.week.end === r.end && v.placement.left.matched != null && v.member.address != null;
}

// The last day of the week is sent: it falls in the same week for the database before and after the Sunday-cycle update.
const rpcWeekDate = (weekStart: string) => weekRangeOf(weekStart).end;

export async function fetchWeeklyVoucher(weekStart: string, memberCode?: string): Promise<VoucherData> {
  const { data, error } = await (supabase.rpc as any)("get_weekly_voucher", {
    p_week_start: rpcWeekDate(weekStart), p_member_code: memberCode?.trim() || null,
  });
  if (error) throw new Error("The voucher could not be loaded. Please try again.");
  if (!data || data.error) throw new Error("Member ID not found.");
  return normalizeVoucher(data);
}

export type VoucherListRow = { member_code: string; full_name: string; net_amount: number };
export async function fetchVoucherList(weekStart: string): Promise<VoucherListRow[]> {
  const rows: VoucherListRow[] = [];
  let offset = 0;
  while (true) {
    const { data, error } = await supabase.rpc("admin_weekly_voucher_list", { p_week_start: rpcWeekDate(weekStart) }).range(offset, offset + 199);
    if (error) throw new Error("The member list could not be loaded.");
    if (!data?.length) break;
    rows.push(...data);
    offset += data.length;
  }
  return rows;
}
