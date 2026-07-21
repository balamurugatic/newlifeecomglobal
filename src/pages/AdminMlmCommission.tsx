import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Settings, Save, Sliders, Calculator } from "lucide-react";

type Settings = {
  id: string;
  min_withdrawal: number;
  admin_charge_percent: number;
  tds_percent: number;
  repurchase_deduct_percent: number;
  delivery_charge: number;
  binary_capping_type: "daily" | "weekly" | "monthly";
  binary_ceiling_pair: number;
  daily_cap_amount: number;
  weekly_cap_amount: number;
  monthly_cap_amount: number;
};

const AdminMlmCommission = () => {
  const [s, setS] = useState<Settings | null>(null);
  const [w, setW] = useState<{ id?: string; min_amount: number; max_amount: number; processing_days: number; allowed_days: string; is_enabled: boolean } | null>(null);
  const [sample, setSample] = useState<number>(1000);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const load = async () => {
    const { data } = await supabase.from("mlm_commission_settings").select("*").order("updated_at", { ascending: false }).limit(1).maybeSingle();
    setS(data as any);
    const { data: wd } = await supabase.from("mlm_withdrawal_settings").select("*").order("updated_at", { ascending: false }).limit(1).maybeSingle();
    setW(wd as any);
  };
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!s) return;
    setSaving(true);
    const { id, ...rest } = s;
    await supabase.from("mlm_commission_settings").update({ ...rest, updated_at: new Date().toISOString() }).eq("id", id);
    if (w?.id) await supabase.from("mlm_withdrawal_settings").update({ ...w, updated_at: new Date().toISOString() }).eq("id", w.id);
    setSaving(false);
    toast({ title: "Settings saved" });
  };

  if (!s) return <AdminLayout><p className="p-6">Loading…</p></AdminLayout>;

  const adminCut = (sample * (s.admin_charge_percent || 0)) / 100;
  const tdsCut = (sample * (s.tds_percent || 0)) / 100;
  const repurchaseCut = (sample * (s.repurchase_deduct_percent || 0)) / 100;
  const net = Math.max(0, sample - adminCut - tdsCut - repurchaseCut);
  const totalDedPct = (s.admin_charge_percent || 0) + (s.tds_percent || 0) + (s.repurchase_deduct_percent || 0);

  return (
    <AdminLayout>
      <div className="p-6 space-y-6 max-w-4xl">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold flex items-center gap-2"><Settings className="w-6 h-6" /> Commission Settings</h1>
            <p className="text-sm text-muted-foreground mt-1">Set the deductions applied on every pair-matching payout. Pair amounts (₹ per pair by PV) are managed in <Link to="/admin/mlm-slabs" className="text-primary underline">Pair Matching Slabs</Link>.</p>
          </div>
          <Button onClick={save} disabled={saving}><Save className="w-4 h-4 mr-1" /> {saving ? "Saving…" : "Save"}</Button>
        </div>

        {/* Deductions */}
        <Card><CardContent className="p-6 space-y-4">
          <h2 className="font-bold border-b pb-2 flex items-center gap-2"><Sliders className="w-4 h-4" /> Deductions (applied on gross pair income)</h2>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <Label>Admin Charge %</Label>
              <Input type="number" step="0.1" value={s.admin_charge_percent} onChange={(e) => setS({ ...s, admin_charge_percent: Number(e.target.value) })} />
              <p className="text-[10px] text-muted-foreground mt-1">Company service charge</p>
            </div>
            <div>
              <Label>TDS %</Label>
              <Input type="number" step="0.1" value={s.tds_percent} onChange={(e) => setS({ ...s, tds_percent: Number(e.target.value) })} />
              <p className="text-[10px] text-muted-foreground mt-1">Income tax deduction at source</p>
            </div>
            <div>
              <Label>Repurchase %</Label>
              <Input type="number" step="0.1" value={s.repurchase_deduct_percent} onChange={(e) => setS({ ...s, repurchase_deduct_percent: Number(e.target.value) })} />
              <p className="text-[10px] text-muted-foreground mt-1">Moves to Repurchase Wallet</p>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label>Minimum Withdrawal (₹)</Label>
              <Input type="number" value={s.min_withdrawal} onChange={(e) => setS({ ...s, min_withdrawal: Number(e.target.value) })} />
            </div>
            <div>
              <Label>Delivery Charge (₹)</Label>
              <Input type="number" value={s.delivery_charge} onChange={(e) => setS({ ...s, delivery_charge: Number(e.target.value) })} />
            </div>
          </div>
        </CardContent></Card>

        {/* Live Preview */}
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="p-6 space-y-4">
            <h2 className="font-bold border-b border-primary/20 pb-2 flex items-center gap-2"><Calculator className="w-4 h-4" /> Live Payout Preview</h2>
            <div className="flex items-end gap-3">
              <div className="flex-1 max-w-xs">
                <Label>Sample pair income (₹)</Label>
                <Input type="number" value={sample} onChange={(e) => setSample(Number(e.target.value) || 0)} />
              </div>
              <p className="text-xs text-muted-foreground pb-2">Try 1000 (100 PV pair), 500, 300…</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
              <div className="p-3 rounded-lg bg-background border">
                <p className="text-[10px] uppercase text-muted-foreground">Gross</p>
                <p className="text-xl font-bold">₹{sample.toFixed(0)}</p>
              </div>
              <div className="p-3 rounded-lg bg-background border">
                <p className="text-[10px] uppercase text-muted-foreground">Admin {s.admin_charge_percent}%</p>
                <p className="text-xl font-bold text-red-600">−₹{adminCut.toFixed(0)}</p>
              </div>
              <div className="p-3 rounded-lg bg-background border">
                <p className="text-[10px] uppercase text-muted-foreground">TDS {s.tds_percent}%</p>
                <p className="text-xl font-bold text-red-600">−₹{tdsCut.toFixed(0)}</p>
              </div>
              <div className="p-3 rounded-lg bg-background border">
                <p className="text-[10px] uppercase text-muted-foreground">Repurchase {s.repurchase_deduct_percent}%</p>
                <p className="text-xl font-bold text-amber-600">−₹{repurchaseCut.toFixed(0)}</p>
              </div>
              <div className="p-3 rounded-lg bg-primary text-primary-foreground">
                <p className="text-[10px] uppercase opacity-80">Net to Wallet</p>
                <p className="text-xl font-bold">₹{net.toFixed(0)}</p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Total deduction: <strong>{totalDedPct}%</strong> — User's wallet balance shows the <strong>Net</strong> amount after these cuts.</p>
          </CardContent>
        </Card>

        {/* Capping */}
        <Card><CardContent className="p-6 space-y-4">
          <h2 className="font-bold border-b pb-2">Income Capping (max payout limit)</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label>Capping Type</Label>
              <select className="flex h-10 w-full rounded-md border border-input bg-background px-3" value={s.binary_capping_type} onChange={(e) => setS({ ...s, binary_capping_type: e.target.value as any })}>
                <option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option>
              </select>
            </div>
            <div><Label>Max Pairs per Cycle</Label><Input type="number" value={s.binary_ceiling_pair} onChange={(e) => setS({ ...s, binary_ceiling_pair: Number(e.target.value) })} /></div>
            <div><Label>Daily Cap (₹)</Label><Input type="number" value={s.daily_cap_amount} onChange={(e) => setS({ ...s, daily_cap_amount: Number(e.target.value) })} /></div>
            <div><Label>Weekly Cap (₹)</Label><Input type="number" value={s.weekly_cap_amount} onChange={(e) => setS({ ...s, weekly_cap_amount: Number(e.target.value) })} /></div>
            <div><Label>Monthly Cap (₹)</Label><Input type="number" value={s.monthly_cap_amount} onChange={(e) => setS({ ...s, monthly_cap_amount: Number(e.target.value) })} /></div>
          </div>
        </CardContent></Card>

        {w && (
          <Card><CardContent className="p-6 space-y-4">
            <h2 className="font-bold border-b pb-2">Withdrawal Rules</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div><Label>Min Amount (₹)</Label><Input type="number" value={w.min_amount} onChange={(e) => setW({ ...w, min_amount: Number(e.target.value) })} /></div>
              <div><Label>Max Amount (₹)</Label><Input type="number" value={w.max_amount} onChange={(e) => setW({ ...w, max_amount: Number(e.target.value) })} /></div>
              <div><Label>Processing Days</Label><Input type="number" value={w.processing_days} onChange={(e) => setW({ ...w, processing_days: Number(e.target.value) })} /></div>
              <div><Label>Allowed Days (comma separated)</Label><Input value={w.allowed_days} onChange={(e) => setW({ ...w, allowed_days: e.target.value })} /></div>
            </div>
          </CardContent></Card>
        )}
      </div>
    </AdminLayout>
  );
};
export default AdminMlmCommission;
