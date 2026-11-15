import { useCallback, useEffect, useRef, useState } from "react";
import { supabaseAdmin } from "@/integrations/supabase/client";
import { resolvePeriod } from "@/lib/reportPeriod";

type Summary = Record<string, number>;
type Order = { order_id: string; user_name: string; date: string; amount: number; payment_status: string };
type Overview = {
  users: number; kyc: number; business: Summary; week: Summary;
  withdrawals: Summary; payments: Summary; orders: Order[];
  payouts: { count: number; amount: number; failed: number };
};

// Read the existing report engines; never recompute sales from a capped row list.
export const useAdminOverview = (enabled: boolean) => {
  const [data, setData] = useState<Overview>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date>();
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    if (!enabled) return;
    const request = ++generation.current;
    setLoading(true);
    setError(null);
    try {
      const allTime = { p_start: "1970-01-01T00:00:00.000Z", p_end: new Date().toISOString() };
      const week = resolvePeriod("this_week");
      const rpc = (name: "admin_business_report" | "admin_withdrawal_report" | "admin_payments_report", args = allTime) => supabaseAdmin.rpc(name, args);
      // Page every payout row so large queues are not silently truncated at 1,000.
      const readPayouts = async () => {
        const result = { count: 0, amount: 0, failed: 0 };
        for (let offset = 0; ; offset += 1000) {
          const response = await supabaseAdmin.from("payout_requests").select("amount,status").in("status", ["pending", "manual_review", "failed"]).order("id").range(offset, offset + 999);
          if (response.error) throw response.error;
          for (const row of response.data ?? []) {
            if (row.status === "failed") result.failed += 1;
            else { result.count += 1; result.amount += Number(row.amount); }
          }
          if ((response.data?.length ?? 0) < 1000) break;
        }
        return result;
      };
      const [users, kyc, business, weekly, withdrawals, payments, payouts, pendingWithdrawals] = await Promise.all([
        supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }).is("deleted_at", null).eq("is_service_center", false),
        supabaseAdmin.from("user_kyc").select("id", { count: "exact", head: true }).eq("status", "pending"),
        rpc("admin_business_report"),
        rpc("admin_business_report", { p_start: week.start.toISOString(), p_end: week.end.toISOString() }),
        rpc("admin_withdrawal_report"), rpc("admin_payments_report"), readPayouts(),
        supabaseAdmin.from("withdrawal_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
      ]);
      for (const response of [users, kyc, business, weekly, withdrawals, payments, pendingWithdrawals]) if (response.error) throw response.error;
      if (request !== generation.current) return;
      setData({ users: users.count ?? 0, kyc: kyc.count ?? 0,
        business: (business.data as { summary: Summary }).summary,
        week: (weekly.data as { summary: Summary }).summary,
        withdrawals: { ...(withdrawals.data as { summary: Summary }).summary, pending_requests: pendingWithdrawals.count ?? 0 },
        payments: (payments.data as { summary: Summary }).summary,
        orders: ((business.data as { rows: Order[] }).rows ?? []).slice(0, 5), payouts });
      setUpdatedAt(new Date());
    } catch (cause) {
      if (request === generation.current) setError(cause instanceof Error ? cause.message : "Unable to load overview");
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }, [enabled]);
  useEffect(() => {
    void refresh();
    return () => { generation.current += 1; };
  }, [refresh]);
  return { data, loading, error, refresh, updatedAt };
};