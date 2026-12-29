import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Sparkles } from "lucide-react";

type Pv = {
  self_pv: number; lifetime_pv: number;
  today_pv: number; week_pv: number; month_pv: number;
  total_left_pv: number; total_right_pv: number;
  active_left_pv: number; active_right_pv: number;
  matched_pv: number; matched_left_pv: number; matched_right_pv: number;
  cf_left_pv: number; cf_right_pv: number;
  total_matching_pv: number; total_matching_pairs: number;
  matching_bonus_earned: number; pending_matching_pv: number;
  pair_pv_size: number; next_eligible_pv: number;
};

const num = (v: any) => Number(v || 0).toLocaleString("en-IN");

const Stat = ({ label, value, accent }: { label: string; value: any; accent?: string }) => (
  <div>
    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
    <p className={`font-bold text-sm mt-0.5 ${accent || "text-foreground"}`}>{value}</p>
  </div>
);

const PvSummaryCard = () => {
  const { user } = useAuth();
  const [pv, setPv] = useState<Pv | null>(null);

  const load = async () => {
    const { data } = await supabase.rpc("get_user_pv_dashboard" as any);
    if (data && !(data as any).error) setPv(data as any);
  };

  useEffect(() => {
    if (!user) return;
    load();
    const ch = supabase
      .channel("pv-realtime-" + user.id)
      .on("postgres_changes", { event: "*", schema: "public", table: "mlm_members", filter: `user_id=eq.${user.id}` }, load)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "binary_pv_history", filter: `user_id=eq.${user.id}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user?.id]);

  if (!pv) return null;

  return (
    <Card className="border-border bg-card">
      <CardContent className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles className="w-5 h-5 text-primary" />
          <h2 className="font-display font-bold text-foreground">PV Summary</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Stat label="Total Left PV" value={num(pv.total_left_pv)} />
          <Stat label="Total Right PV" value={num(pv.total_right_pv)} />
          <Stat label="Matched Left PV" value={num(pv.matched_left_pv)} />
          <Stat label="Matched Right PV" value={num(pv.matched_right_pv)} />
          <Stat label="Matched PV" value={num(pv.matched_pv)} accent="text-primary" />
          <Stat label="Left Carry Forward PV" value={num(pv.cf_left_pv)} accent="text-primary" />
          <Stat label="Right Carry Forward PV" value={num(pv.cf_right_pv)} accent="text-primary" />
        </div>
      </CardContent>
    </Card>
  );
};

export default PvSummaryCard;
