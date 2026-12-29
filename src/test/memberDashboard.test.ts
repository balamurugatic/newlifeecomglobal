import { describe, expect, it } from "vitest";
import { countMembersByStatus, isEligibleCompletedSale, sumDistinctEligibleSales, type DashboardOrder } from "@/lib/memberDashboard";

const order = (overrides: Partial<DashboardOrder>): DashboardOrder => ({
  id: "order-1",
  user_id: "direct-1",
  total: 100,
  payment_status: "paid",
  order_status: "delivered",
  ...overrides,
});

describe("member dashboard sales rules", () => {
  it("calculates direct sales from direct referrals only", () => {
    const orders = [order({ total: 100 }), order({ id: "order-2", user_id: "indirect-1", total: 250 })];
    expect(sumDistinctEligibleSales(orders, new Set(["direct-1"]))).toBe(100);
  });

  it("calculates team sales across direct and indirect referrals, excluding self", () => {
    const orders = [
      order({ total: 100 }),
      order({ id: "order-2", user_id: "indirect-1", total: 250 }),
      order({ id: "order-3", user_id: "self", total: 999 }),
    ];
    expect(sumDistinctEligibleSales(orders, new Set(["direct-1", "indirect-1"]))).toBe(350);
  });

  it("excludes cancelled, failed and refunded orders", () => {
    expect(isEligibleCompletedSale(order({ order_status: "cancelled" }))).toBe(false);
    expect(isEligibleCompletedSale(order({ payment_status: "failed", order_status: "placed" }))).toBe(false);
    expect(isEligibleCompletedSale(order({ order_status: "refunded" }))).toBe(false);
    expect(isEligibleCompletedSale(order({ order_status: "delivered" }))).toBe(true);
  });

  it("counts the same order id only once", () => {
    const duplicate = order({ total: 100 });
    expect(sumDistinctEligibleSales([duplicate, duplicate], new Set(["direct-1"]))).toBe(100);
  });

  it("removes an order from sales when its status becomes refunded", () => {
    const paid = order({ order_status: "delivered" });
    const refunded = { ...paid, order_status: "refunded" };
    expect(sumDistinctEligibleSales([paid], new Set(["direct-1"]))).toBe(100);
    expect(sumDistinctEligibleSales([refunded], new Set(["direct-1"]))).toBe(0);
  });

  it("counts active and inactive team members", () => {
    expect(countMembersByStatus(["active", "inactive", "pending", null, "active"])).toEqual({ active: 2, inactive: 3 });
  });
});

import { heldDesignation, packageLabel } from "@/lib/memberDashboard";

describe("designation is kept once achieved", () => {
  const row = (week_start: string, auto_rank: string | null, auto_level: number | null) =>
    ({ week_start, auto_rank, auto_level, override_rank: null, override_level: null });

  it("keeps Senior Business Associate in a later week with zero pairs", () => {
    const rows = [row("2027-01-10", null, null), row("2027-01-03", "Senior Business Associate", 2)];
    expect(heldDesignation(rows, "2027-01-10")).toEqual({ rank: "Senior Business Associate", level: 2, manual: false });
  });
  it("moves up when a higher position is achieved and never down", () => {
    const rows = [row("2027-01-17", "Business Associate", 1), row("2027-01-10", "Team Leader", 3), row("2027-01-03", "Senior Business Associate", 2)];
    expect(heldDesignation(rows, "2027-01-17").rank).toBe("Team Leader");
  });
  it("has no designation before the first one is achieved", () => {
    expect(heldDesignation([row("2027-01-03", null, null)], "2027-01-03").rank).toBeNull();
  });
});

describe("package shown to members", () => {
  it("shows the package name, never an internal id", () => {
    const id = "3f2a1b4c-5d6e-4f70-8a9b-0c1d2e3f4a5b";
    expect(packageLabel(id, "POWER PACKAGE 200", null)).toBe("POWER PACKAGE 200");
    expect(packageLabel(id, null, "NEWLIFE PACKAGE 2")).toBe("NEWLIFE PACKAGE 2");
    expect(packageLabel(id, null, null)).toBe("");
    expect(packageLabel("BASIC", null, null)).toBe("BASIC");
  });
});
