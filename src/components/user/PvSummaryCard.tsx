import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { ArrowLeftRight, TrendingUp, Layers, Sparkles } from "lucide-react";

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
    <div className="space-y-4">
      {/* PV Summary strip */}
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
        <CardContent className="p-5">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-5 h-5 text-primary" />
            <h2 className="font-display font-bold text-foreground">PV Summary</h2>
            <span className="ml-auto text-xs text-muted-foreground">Pair PV: <b>{pv.pair_pv_size}</b></span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Stat label="Self PV" value={num(pv.self_pv)} accent="text-primary" />
            <Stat label="Total Left PV" value={num(pv.total_left_pv)} />
            <Stat label="Total Right PV" value={num(pv.total_right_pv)} />
            <Stat label="Matched PV" value={num(pv.matched_pv)} accent="text-emerald-600" />
            <Stat label="CF Left PV" value={num(pv.cf_left_pv)} accent="text-amber-600" />
            <Stat label="CF Right PV" value={num(pv.cf_right_pv)} accent="text-amber-600" />
            <Stat label="Today's PV" value={num(pv.today_pv)} />
            <Stat label="This Week PV" value={num(pv.week_pv)} />
            <Stat label="This Month PV" value={num(pv.month_pv)} />
            <Stat label="Lifetime PV" value={num(pv.lifetime_pv)} accent="text-primary" />
          </div>
        </CardContent>
      </Card>

      {/* Binary statistics grid */}
      <div className="grid md:grid-cols-3 gap-4">
        {/* LEFT */}
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <ArrowLeftRight className="w-4 h-4 text-blue-600" />
              <h3 className="font-display font-bold text-sm">Left Team</h3>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Total Left PV" value={num(pv.total_left_pv)} />
              <Stat label="Active Left PV" value={num(pv.active_left_pv)} />
              <Stat label="Matched Left PV" value={num(pv.matched_left_pv)} accent="text-emerald-600" />
              <Stat label="Carry Fwd Left" value={num(pv.cf_left_pv)} accent="text-amber-600" />
            </div>
          </CardContent>
        </Card>

        {/* RIGHT */}
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <ArrowLeftRight className="w-4 h-4 text-purple-600 rotate-180" />
              <h3 className="font-display font-bold text-sm">Right Team</h3>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Total Right PV" value={num(pv.total_right_pv)} />
              <Stat label="Active Right PV" value={num(pv.active_right_pv)} />
              <Stat label="Matched Right PV" value={num(pv.matched_right_pv)} accent="text-emerald-600" />
              <Stat label="Carry Fwd Right" value={num(pv.cf_right_pv)} accent="text-amber-600" />
            </div>
          </CardContent>
        </Card>

        {/* MATCHING */}
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              <h3 className="font-display font-bold text-sm">Matching</h3>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Total Matching PV" value={num(pv.total_matching_pv)} accent="text-emerald-600" />
              <Stat label="Total Pairs" value={num(pv.total_matching_pairs)} />
              <Stat label="Bonus Earned" value={"₹" + num(pv.matching_bonus_earned)} accent="text-primary" />
              <Stat label="Pending Match PV" value={num(pv.pending_matching_pv)} accent="text-amber-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Carry forward summary */}
      <Card className="border-amber-500/20 bg-amber-500/5">
        <CardContent className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
              <Layers className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Left Carry Forward</p>
              <p className="font-bold text-foreground">{num(pv.cf_left_pv)} PV</p>
            </div>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Right Carry Forward</p>
            <p className="font-bold text-foreground mt-1">{num(pv.cf_right_pv)} PV</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Next Match Eligible</p>
            <p className="font-bold text-primary mt-1">
              {pv.next_eligible_pv === 0 ? "Ready 🎉" : num(pv.next_eligible_pv) + " PV needed"}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default PvSummaryCard;
