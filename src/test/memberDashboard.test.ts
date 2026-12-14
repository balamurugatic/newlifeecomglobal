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
