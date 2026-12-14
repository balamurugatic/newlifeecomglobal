import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type MemberDashboardMetrics = {
  total_direct_referrals: number;
  total_team_members: number;
  total_direct_sales: number;
  total_team_sales: number;
  total_active_members: number;
  total_inactive_members: number;
};

export type DirectReferral = {
  member_code: string;
  full_name: string;
  joining_date: string;
  package: string | null;
  account_status: string;
};

const EMPTY_METRICS: MemberDashboardMetrics = {
  total_direct_referrals: 0,
  total_team_members: 0,
  total_direct_sales: 0,
  total_team_sales: 0,
  total_active_members: 0,
  total_inactive_members: 0,
};

const asMetrics = (value: any): MemberDashboardMetrics => ({
  total_direct_referrals: Number(value?.total_direct_referrals || 0),
  total_team_members: Number(value?.total_team_members || 0),
  total_direct_sales: Number(value?.total_direct_sales || 0),
  total_team_sales: Number(value?.total_team_sales || 0),
  total_active_members: Number(value?.total_active_members || 0),
  total_inactive_members: Number(value?.total_inactive_members || 0),
});

/** Live member-only totals; refreshes after order/member changes without a reload. */
export function useMemberDashboardMetrics(userId?: string) {
  const { data } = useQuery({
    queryKey: ["member-dashboard-metrics", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_member_dashboard_metrics" as any);
      if (error) throw error;
      return asMetrics(data);
    },
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
  });
  return data ?? EMPTY_METRICS;
}

/** Level 1 only: rows are limited server-side to the signed-in member's sponsor_id. */
export function useDirectReferrals(userId?: string) {
  const { data } = useQuery({
    queryKey: ["direct-referrals", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_my_direct_referrals" as any);
      if (error) throw error;
      return (data || []) as DirectReferral[];
    },
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
  });
  return data ?? [];
}
