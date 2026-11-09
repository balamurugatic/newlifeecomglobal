import { describe, it, expect } from "vitest";
import { computeLine, computePackageTotals } from "@/lib/packagePricing";

describe("MRP-only package pricing (GST-inclusive)", () => {
  it("back-calculates included GST from MRP", () => {
    const { lineTotal, gstAmount } = computeLine(1180, 1, 18);
    expect(lineTotal).toBe(1180);
    expect(gstAmount).toBe(180);
  });

  it("handles 5% GST", () => {
    const { lineTotal, gstAmount } = computeLine(1000, 1, 5);
    expect(lineTotal).toBe(1000);
    expect(gstAmount).toBe(47.62);
  });

  it("multiplies by quantity", () => {
    const { lineTotal, gstAmount } = computeLine(590, 2, 12);
    expect(lineTotal).toBe(1180);
    expect(gstAmount).toBe(126.43);
  });

  it("grand total equals total MRP and sums PV", () => {
    const t = computePackageTotals([
      { unit_mrp: 1180, quantity: 1, unit_pv: 30, gst_percent: 18 },
      { unit_mrp: 1000, quantity: 2, unit_pv: 10, gst_percent: 5 },
    ]);
    expect(t.mrp).toBe(3180);
    expect(t.grandTotal).toBe(3180);
    expect(t.pv).toBe(50);
    expect(t.gst).toBe(180 + 95.24);
  });

  it("zero GST means zero tax", () => {
    const { gstAmount } = computeLine(500, 1, 0);
    expect(gstAmount).toBe(0);
  });
});
