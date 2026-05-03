import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ShoppingCart, Search, Plus, Minus, Save } from "lucide-react";

type Row = {
  user_id: string;
  full_name: string;
  member_code: string | null;
  mobile: string | null;
  balance: number;
  total_credited: number;
  total_spent: number;
};

const AdminRepurchaseWallet = () => {
  const { toast } = useToast();
  const [rows, setRows] = useState<Row[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState({ id: "", enabled: true, auto_credit_percent: 10 });
  const [saving, setSaving] = useState(false);

  // adjust dialog
  const [target, setTarget] = useState<Row | null>(null);
  const [adjAmount, setAdjAmount] = useState("");
  const [adjNote, setAdjNote] = useState("");
  const [adjMode, setAdjMode] = useState<"credit" | "debit">("credit");
  const [adjBusy, setAdjBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    const [{ data: profiles }, { data: members }, { data: wallets }, { data: s }] = await Promise.all([
      supabase.from("profiles").select("user_id,full_name,mobile"),
      supabase.from("mlm_members").select("user_id,member_code"),
      supabase.from("repurchase_wallets").select("user_id,balance,total_credited,total_spent"),
      supabase.from("repurchase_settings").select("*").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    const memMap = new Map((members || []).map(m => [m.user_id, m.member_code]));
    const walMap = new Map((wallets || []).map(w => [w.user_id, w]));
    const merged: Row[] = (profiles || []).map(p => {
      const w: any = walMap.get(p.user_id) || { balance: 0, total_credited: 0, total_spent: 0 };
      return {
        user_id: p.user_id,
        full_name: p.full_name,
        mobile: p.mobile,
        member_code: memMap.get(p.user_id) || null,
        balance: Number(w.balance),
        total_credited: Number(w.total_credited),
        total_spent: Number(w.total_spent),
      };
    });
    merged.sort((a, b) => b.balance - a.balance);
    setRows(merged);
    if (s) setSettings({ id: s.id, enabled: s.enabled, auto_credit_percent: Number(s.auto_credit_percent) });
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const filtered = rows.filter(r => {
    const q = search.toLowerCase();
    if (!q) return true;
    return r.full_name?.toLowerCase().includes(q)
      || r.member_code?.toLowerCase().includes(q)
      || r.mobile?.toLowerCase().includes(q);
  });

  const saveSettings = async () => {
    setSaving(true);
    const { error } = await supabase.from("repurchase_settings").update({
      enabled: settings.enabled,
      auto_credit_percent: settings.auto_credit_percent,
      updated_at: new Date().toISOString(),
    }).eq("id", settings.id);
    setSaving(false);
    if (error) toast({ title: "Save failed", description: error.message, variant: "destructive" });
    else toast({ title: "Settings saved" });
  };

  const submitAdjust = async () => {
    if (!target) return;
    const amt = parseFloat(adjAmount);
    if (!amt || amt <= 0) { toast({ title: "Enter a valid amount", variant: "destructive" }); return; }
    setAdjBusy(true);
    const signed = adjMode === "credit" ? amt : -amt;
    const { error } = await supabase.rpc("admin_adjust_repurchase_wallet", {
      p_user_id: target.user_id, p_amount: signed, p_note: adjNote || null,
    });
    setAdjBusy(false);
    if (error) { toast({ title: "Failed", description: error.message, variant: "destructive" }); return; }
    toast({ title: `${adjMode === "credit" ? "Credited" : "Debited"} ₹${amt}` });
    setTarget(null); setAdjAmount(""); setAdjNote(""); setAdjMode("credit");
    load();
  };

  return (
    <AdminLayout>
      <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">
        <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
          <ShoppingCart className="w-6 h-6" /> Repurchase Wallet Management
        </h1>

        <Card>
          <CardContent className="p-5 space-y-4">
            <h2 className="font-bold">Auto-credit Settings</h2>
            <div className="flex items-center gap-3">
              <Switch checked={settings.enabled} onCheckedChange={v => setSettings({ ...settings, enabled: v })} />
              <span className="text-sm">Enable auto-credit from MLM income</span>
            </div>
            <div className="max-w-xs">
              <Label className="text-xs">Auto-credit % of MLM income</Label>
              <Input type="number" min={0} max={100} step="0.01"
                value={settings.auto_credit_percent}
                onChange={e => setSettings({ ...settings, auto_credit_percent: Number(e.target.value) })} />
              <p className="text-[10px] text-muted-foreground mt-1">
                When enabled, this % of every MLM income credit is auto-routed to the user's repurchase wallet.
              </p>
            </div>
            <Button onClick={saveSettings} disabled={saving} className="rounded-full">
              <Save className="w-4 h-4 mr-1" /> {saving ? "Saving..." : "Save Settings"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="font-bold">Users ({filtered.length})</h2>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-2 top-2.5 text-muted-foreground" />
                <Input className="pl-8 w-64" placeholder="Search name / code / mobile" value={search} onChange={e => setSearch(e.target.value)} />
              </div>
            </div>
            {loading ? (
              <p className="text-center py-6 text-muted-foreground">Loading...</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted-foreground border-b">
                      <th className="py-2 px-2">Member</th>
                      <th className="py-2 px-2">Code</th>
                      <th className="py-2 px-2">Mobile</th>
                      <th className="py-2 px-2 text-right">Balance</th>
                      <th className="py-2 px-2 text-right">Credited</th>
                      <th className="py-2 px-2 text-right">Spent</th>
                      <th className="py-2 px-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(r => (
                      <tr key={r.user_id} className="border-b hover:bg-muted/40">
                        <td className="py-2 px-2 font-medium">{r.full_name}</td>
                        <td className="py-2 px-2 text-muted-foreground">{r.member_code || "—"}</td>
                        <td className="py-2 px-2 text-muted-foreground">{r.mobile || "—"}</td>
                        <td className="py-2 px-2 text-right font-bold text-amber-600">₹{r.balance.toLocaleString()}</td>
                        <td className="py-2 px-2 text-right">₹{r.total_credited.toLocaleString()}</td>
                        <td className="py-2 px-2 text-right">₹{r.total_spent.toLocaleString()}</td>
                        <td className="py-2 px-2 text-right">
                          <Button size="sm" variant="outline" onClick={() => setTarget(r)}>Adjust</Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Dialog open={!!target} onOpenChange={(o) => !o && setTarget(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Adjust Repurchase Wallet</DialogTitle>
            </DialogHeader>
            {target && (
              <div className="space-y-4">
                <div className="text-sm">
                  <p className="font-medium">{target.full_name}</p>
                  <p className="text-xs text-muted-foreground">Current balance: ₹{target.balance.toLocaleString()}</p>
                </div>
                <div className="flex gap-2">
                  <Button variant={adjMode === "credit" ? "default" : "outline"} className="flex-1" onClick={() => setAdjMode("credit")}>
                    <Plus className="w-4 h-4 mr-1" /> Credit
                  </Button>
                  <Button variant={adjMode === "debit" ? "default" : "outline"} className="flex-1" onClick={() => setAdjMode("debit")}>
                    <Minus className="w-4 h-4 mr-1" /> Debit
                  </Button>
                </div>
                <div>
                  <Label className="text-xs">Amount (₹)</Label>
                  <Input type="number" min="1" value={adjAmount} onChange={e => setAdjAmount(e.target.value)} />
                </div>
                <div>
                  <Label className="text-xs">Note (optional)</Label>
                  <Textarea rows={2} value={adjNote} onChange={e => setAdjNote(e.target.value)} placeholder="Reason for adjustment" />
                </div>
                <Button onClick={submitAdjust} disabled={adjBusy} className="w-full btn-gold">
                  {adjBusy ? "Submitting..." : `${adjMode === "credit" ? "Credit" : "Debit"} ₹${adjAmount || 0}`}
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
};

export default AdminRepurchaseWallet;
