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

export type RankRow = {
  week_start: string;
  auto_rank: string | null; auto_level: number | null;
  override_rank: string | null; override_level: number | null;
};
export type HeldDesignation = { rank: string | null; level: number; manual: boolean };

/**
 * A designation once achieved is kept: a later week with fewer or no pairs never
 * removes or lowers it. Only an admin's manual setting for the current week replaces it.
 */
export function heldDesignation(rows: RankRow[], currentWeekStart?: string): HeldDesignation {
  const cur = rows.find((r) => r.week_start === currentWeekStart);
  if (cur?.override_rank) return { rank: cur.override_rank, level: Number(cur.override_level || 0), manual: true };
  let best: HeldDesignation = { rank: null, level: 0, manual: false };
  let bestWeek = "";
  for (const r of rows) {
    const rank = r.override_rank ?? r.auto_rank;
    if (!rank) continue;
    const level = Number((r.override_rank ? r.override_level : r.auto_level) || 0);
    if (level > best.level || (level === best.level && r.week_start > bestWeek)) {
      best = { rank, level, manual: false };
      bestWeek = r.week_start;
    }
  }
  return best;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Package name for display; an internal record id is never shown to a member. */
export function packageLabel(joinPackage?: string | null, masterName?: string | null, pinPackage?: string | null): string {
  const raw = (joinPackage || "").trim();
  return (masterName || "").trim() || (pinPackage || "").trim() || (raw && !UUID.test(raw) ? raw : "");
}
