import { describe, it, expect } from "vitest";
import { computeCommission, DEFAULT_DEDUCTIONS } from "@/lib/commission";

describe("pair matching commission (Admin 5% + TDS 2% + Repurchase 3%)", () => {
  const cases: [number, number][] = [
    [1800, 1620],
    [270, 243],
    [837, 753.3],
    [558, 502.2],
    [300, 279 + 9 - 9], // 300 -> 270
  ];

  it.each(cases)("gross %s -> net %s", (gross, net) => {
    expect(computeCommission(gross).net).toBeCloseTo(net, 2);
  });

  it("splits deductions from the same gross", () => {
    const b = computeCommission(1800);
    expect(b.admin).toBe(90);
    expect(b.tds).toBe(36);
    expect(b.repurchase).toBe(54);
    expect(b.totalDeduction).toBe(180);
    expect(b.net).toBe(1620);
  });

  it("uses exactly 10% total with the configured defaults", () => {
    const { adminPercent, tdsPercent, repurchasePercent } = DEFAULT_DEDUCTIONS;
    expect(adminPercent + tdsPercent + repurchasePercent).toBe(10);
  });
});
