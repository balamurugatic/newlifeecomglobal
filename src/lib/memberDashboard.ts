// Testable mirror of the order-eligibility rules in get_member_dashboard_metrics.
// The database remains the source of truth; this helper never fetches or stores data.

export type DashboardOrder = {
  id: string;
  user_id: string;
  total: number;
  payment_status: string;
  order_status: string | null;
};

const EXCLUDED_ORDER_STATUSES = new Set(["cancelled", "canceled", "failed", "refunded"]);

export function isEligibleCompletedSale(order: Pick<DashboardOrder, "payment_status" | "order_status">) {
  return order.payment_status === "paid" &&
    !EXCLUDED_ORDER_STATUSES.has((order.order_status || "").toLowerCase());
}

/** Count each order id once, matching the DISTINCT eligible_orders database CTE. */
export function sumDistinctEligibleSales(orders: DashboardOrder[], memberUserIds: ReadonlySet<string>) {
  const counted = new Set<string>();
  return orders.reduce((sum, order) => {
    if (counted.has(order.id) || !memberUserIds.has(order.user_id) || !isEligibleCompletedSale(order)) return sum;
    counted.add(order.id);
    return sum + Number(order.total || 0);
  }, 0);
}

export function countMembersByStatus(statuses: Array<string | null>) {
  return statuses.reduce(
    (counts, status) => ({
      active: counts.active + (status === "active" ? 1 : 0),
      inactive: counts.inactive + (status === "active" ? 0 : 1),
    }),
    { active: 0, inactive: 0 },
  );
}
