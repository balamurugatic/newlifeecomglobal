import { describe, expect, it } from "vitest";
import { amountInWords } from "@/lib/amountInWords";
import { shiftWeek, summarizeVoucher, weekStartOf, VoucherIncome } from "@/lib/weeklyVoucher";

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

  it("uses Monday to Sunday weeks", () => {
    expect(weekStartOf("2026-12-26")).toBe("2026-12-21");
    expect(weekStartOf("2026-12-21")).toBe("2026-12-21");
    expect(weekStartOf("2026-12-27")).toBe("2026-12-21");
    expect(shiftWeek("2026-12-21", -1)).toBe("2026-12-14");
  });

  it("writes the net payable in words", () => {
    expect(amountInWords(450)).toBe("Rupees Four Hundred Fifty Only");
    expect(amountInWords(123456.5)).toBe("Rupees One Lakh Twenty Three Thousand Four Hundred Fifty Six and Fifty Paise Only");
    expect(amountInWords(0)).toBe("Rupees Zero Only");
  });
});
