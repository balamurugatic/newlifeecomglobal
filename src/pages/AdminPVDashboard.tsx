import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { RefreshCw, Sparkles, TrendingUp } from "lucide-react";

const num = (v: any) => Number(v || 0).toLocaleString("en-IN");

const Stat = ({ label, value, accent }: { label: string; value: any; accent?: string }) => (
  <Card><CardContent className="p-4">
    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
    <p className={`font-display font-bold text-xl mt-1 ${accent || "text-foreground"}`}>{value}</p>
  </CardContent></Card>
);

const AdminPVDashboard = () => {
  const [data, setData] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const load = async () => {
    const { data, error } = await supabase.rpc("admin_pv_dashboard" as any);
    if (error) return toast({ title: error.message, variant: "destructive" });
    setData(data);
  };

  useEffect(() => {
    load();
    const ch = supabase.channel("admin-pv")
      .on("postgres_changes", { event: "*", schema: "public", table: "mlm_members" }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  const rebuild = async () => {
    if (!confirm("Rebuild ALL PV matching from scratch? This reverses prior binary matching credits and replays every active member.")) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("rebuild_all_pv_matching" as any);
    setBusy(false);
    if (error) return toast({ title: error.message, variant: "destructive" });
    toast({ title: "Rebuild complete", description: JSON.stringify(data) });
    load();
  };

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <Sparkles className="w-6 h-6" /> Company PV Dashboard
          </h1>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={load}><RefreshCw className="w-4 h-4 mr-1" /> Refresh</Button>
            <Button size="sm" variant="destructive" onClick={rebuild} disabled={busy}>
              {busy ? "Rebuilding…" : "Rebuild PV Matching"}
            </Button>
          </div>
        </div>

        {data && (
          <>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Stat label="Total Company PV" value={num(data.total_company_pv)} accent="text-primary" />
              <Stat label="Total Left PV" value={num(data.total_left_pv)} />
              <Stat label="Total Right PV" value={num(data.total_right_pv)} />
              <Stat label="Total Matched PV" value={num(data.total_matched_pv)} accent="text-emerald-600" />
              <Stat label="Total Carry Forward" value={num(data.total_cf_pv)} accent="text-amber-600" />
              <Stat label="Total Pairs" value={num(data.total_pairs)} />
              <Stat label="Total Commission Paid" value={"₹" + num(data.total_commission)} accent="text-primary" />
              <Stat label="Pair PV Size (Left + Right)" value={`${num(data.pair_pv_size ?? 100)} + ${num(data.pair_pv_size ?? 100)}`} />
            </div>

            <Card>
              <CardContent className="p-5">
                <div className="flex items-center gap-2 mb-4">
                  <TrendingUp className="w-5 h-5 text-primary" />
                  <h2 className="font-display font-bold">Turnover</h2>
                </div>
                <div className="grid sm:grid-cols-3 gap-4">
                  <Stat label="Today's PV" value={num(data.daily_pv)} />
                  <Stat label="This Week PV" value={num(data.weekly_pv)} />
                  <Stat label="This Month PV" value={num(data.monthly_pv)} />
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </AdminLayout>
  );
};
export default AdminPVDashboard;
