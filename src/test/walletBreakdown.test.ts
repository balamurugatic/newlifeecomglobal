import { describe, it, expect } from "vitest";
import { postedCommissionSummary } from "@/lib/walletBreakdown";

describe("My Wallet commission summary", () => {
  it("shows ₹500 gross as ₹40 admin, ₹10 TDS and ₹450 net with no further deduction", () => {
    const s = postedCommissionSummary({ gross_commission: 500, admin_charge: 40, tds: 10, net_commission: 450 });
    expect(s).toEqual({ gross: 500, admin: 40, tds: 10, net: 450 });
    expect(s.gross - s.admin - s.tds).toBe(s.net);
  });

  it("shows zeros when nothing has been posted", () => {
    expect(postedCommissionSummary(null)).toEqual({ gross: 0, admin: 0, tds: 0, net: 0 });
  });
});
