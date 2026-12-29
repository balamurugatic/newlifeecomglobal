import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { heldDesignation, type HeldDesignation, type RankRow } from "@/lib/memberDashboard";

type Lvl = { level: number; name: string; min: number; max: number | null };
export type WeeklyRank = {
  week_start: string; week_end: string; weekly_pairs: number;
  auto_rank: string | null; auto_level: number | null;
  override_rank: string | null; override_level: number | null;
  upgraded: boolean; levels: Lvl[];
  history: { week_start: string; week_end: string; pairs: number; rank: string | null; manual: boolean }[];
  held: HeldDesignation;
};

/** This week's pairs from the existing rank routine, plus the designation the member keeps from earlier weeks. */
export function useWeeklyRank(userId?: string) {
  const { data } = useQuery({
    queryKey: ["weekly-rank", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_my_weekly_rank" as any);
      if (error) throw error;
      if (!data) return null;
      const { data: rows, error: rowsError } = await supabase
        .from("weekly_rank_results")
        .select("week_start,auto_rank,auto_level,override_rank,override_level")
        .eq("user_id", userId)
        .or("auto_rank.not.is.null,override_rank.not.is.null")
        .order("week_start", { ascending: false })
        .limit(1000);
      if (rowsError) throw rowsError;
      const x = data as any;
      return { ...x, held: heldDesignation((rows || []) as RankRow[], x.week_start) } as WeeklyRank;
    },
    refetchOnWindowFocus: true,
  });
  return data ?? null;
}
