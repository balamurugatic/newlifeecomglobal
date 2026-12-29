import { describe, expect, it } from "vitest";
import { amountInWords } from "@/lib/amountInWords";
import { businessWeekBounds, currentWeekStart, isCurrentFormat, normalizeVoucher, shiftWeek, summarizeVoucher, weekRangeOf, weekStartOf, VoucherIncome } from "@/lib/weeklyVoucher";

const income = (o: Partial<VoucherIncome>): VoucherIncome => ({
  brought_forward: 0, pair_matching: 0, pairs: 0, direct_referral: 0, other_bonuses: 0,
  admin_charges: 0, tds: 0, other_deductions: 0, advance: 0, ...o,
});

describe("weekly income voucher", () => {
  it("deducts admin charge and TDS only once: Rs.500 gross gives Rs.450 net payable", () => {
    const s = summarizeVoucher(income({ pair_matching: 500, admin_charges: 40, tds: 10 }));
    expect(s.gross).toBe(500);
    expect(s.deductions).toBe(50);
    expect(s.netPayable).toBe(450);
  });

  it("ignores earlier balances: Brought Forward is always zero and only weekly income counts", () => {
    const s = summarizeVoucher(income({ brought_forward: 900, pair_matching: 1000, other_bonuses: 200, admin_charges: 96, tds: 24, advance: 500 }));
    expect(s.gross).toBe(1200);
    expect(s.netPayable).toBe(580);
  });

  it("applies no repurchase deduction unless one was posted", () => {
    expect(summarizeVoucher(income({ pair_matching: 500, admin_charges: 40, tds: 10, other_deductions: 0 })).deductions).toBe(50);
  });

  it("uses Sunday to Saturday weeks from Sunday 3 January 2027", () => {
    expect(weekRangeOf("2027-01-03")).toEqual({ start: "2027-01-03", end: "2027-01-09" });
    expect(weekRangeOf("2027-01-09")).toEqual({ start: "2027-01-03", end: "2027-01-09" });
    expect(weekRangeOf("2027-01-10")).toEqual({ start: "2027-01-10", end: "2027-01-16" });
    expect(shiftWeek("2027-01-10", 1)).toBe("2027-01-17");
  });

  it("uses India time: Saturday 23:59 IST is still the old week, Sunday 00:00 IST starts the new one", () => {
    expect(currentWeekStart(new Date("2027-01-09T18:29:00Z"))).toBe("2027-01-03");
    expect(currentWeekStart(new Date("2027-01-09T18:30:00Z"))).toBe("2027-01-10");
  });

  it("keeps earlier weeks Monday to Sunday and closes them with the 28 Dec to 2 Jan week", () => {
    expect(weekRangeOf("2026-12-27")).toEqual({ start: "2026-12-21", end: "2026-12-27" });
    expect(weekRangeOf("2026-12-28")).toEqual({ start: "2026-12-28", end: "2027-01-02" });
    expect(weekRangeOf("2027-01-02")).toEqual({ start: "2026-12-28", end: "2027-01-02" });
    expect(shiftWeek("2026-12-21", -1)).toBe("2026-12-14");
    expect(shiftWeek("2026-12-21", 1)).toBe("2026-12-28");
    expect(shiftWeek("2026-12-28", 1)).toBe("2027-01-03");
    expect(shiftWeek("2027-01-03", -1)).toBe("2026-12-28");
    expect(shiftWeek("2027-01-03", -2)).toBe("2026-12-21");
  });

  it("reads Actual, Matched and Carry Forward PV with the member address, and never a Brought Forward", () => {
    const v = normalizeVoucher({
      voucher_no: "NLV-2027W01-NL1", voucher_date: "2027-01-09",
      member: { code: "NL1", name: "Test Member", address: " 12 Gandhi Road, Salem " },
      week: { number: 1, year: 2027, tag: "2027-W01", start: "2027-01-03", end: "2027-01-09" },
      placement: { left: { actual: 300, matched: 200, cf: 150 }, right: { actual: 200, matched: 200, cf: 0 } },
      income: { brought_forward: 900, pair_matching: 1000, admin_charges: 80, tds: 20 },
    });
    expect(v.placement.left).toEqual({ actual: 300, matched: 200, cf: 150 });
    expect(v.placement.right).toEqual({ actual: 200, matched: 200, cf: 0 });
    expect(v.member.address).toBe("12 Gandhi Road, Salem");
    expect(v.income.brought_forward).toBe(0);
    expect(summarizeVoucher(v.income).netPayable).toBe(900);
    expect(isCurrentFormat(v, "2027-01-03")).toBe(true);
  });

  it("flags a voucher still served for the earlier Monday period or without Matched PV", () => {
    const old = normalizeVoucher({
      voucher_no: "NLV-2027W01-NL1", voucher_date: "2027-01-10", member: { code: "NL1", name: "Test Member" },
      week: { number: 1, year: 2027, start: "2027-01-04", end: "2027-01-10" },
      placement: { left: { bf: 50, current: 300, cf: 150 }, right: { bf: 0, current: 200, cf: 0 } }, income: {},
    });
    expect(old.placement.left).toEqual({ actual: 300, matched: null, cf: 150 });
    expect(old.member.address).toBeNull();
    expect(isCurrentFormat(old, "2027-01-03")).toBe(false);
  });

  it("writes the net payable in words", () => {
    expect(amountInWords(450)).toBe("Rupees Four Hundred Fifty Only");
    expect(amountInWords(123456.5)).toBe("Rupees One Lakh Twenty Three Thousand Four Hundred Fifty Six and Fifty Paise Only");
    expect(amountInWords(0)).toBe("Rupees Zero Only");
  });

  it("gives every weekly report the same Sunday-to-Saturday window", () => {
    const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const mon = new Date(2027, 0, 4, 10, 0); // Monday 4 Jan 2027
    const w = businessWeekBounds(mon);
    expect([ymd(w.start), ymd(w.end)]).toEqual(["2027-01-03", "2027-01-10"]); // end is the next Sunday, exclusive
    const last = businessWeekBounds(mon, -1);
    expect([ymd(last.start), ymd(last.end)]).toEqual(["2026-12-28", "2027-01-03"]); // six-day closing week
    const before = businessWeekBounds(mon, -2);
    expect([ymd(before.start), ymd(before.end)]).toEqual(["2026-12-21", "2026-12-28"]); // earlier weeks stay Monday-Sunday
    expect(ymd(businessWeekBounds(new Date(2027, 0, 9, 23, 59)).start)).toBe("2027-01-03"); // Saturday night
    expect(ymd(businessWeekBounds(new Date(2027, 0, 10, 0, 0)).start)).toBe("2027-01-10"); // Sunday midnight
  });
});
