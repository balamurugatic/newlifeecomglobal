import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Gift, Settings as SettingsIcon, Pencil } from "lucide-react";

const AdminDirectReferral = () => {
  const { toast } = useToast();
  const [s, setS] = useState<any>(null);
  const [overrides, setOverrides] = useState<any[]>([]);
  const [wallets, setWallets] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<Record<string, string>>({});
  const [adjUser, setAdjUser] = useState<any>(null);
  const [adjAmt, setAdjAmt] = useState("");
  const [adjNote, setAdjNote] = useState("");
  const [adjOpen, setAdjOpen] = useState(false);

  const load = async () => {
    const [{ data: settings }, { data: ovs }, { data: dws }] = await Promise.all([
      supabase.from("direct_referral_settings").select("*").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
      supabase.from("direct_referral_package_overrides").select("*").order("package_code"),
      supabase.from("direct_wallets").select("*").order("balance", { ascending: false }).limit(200),
    ]);
    setS(settings);
    setOverrides(ovs || []);
    setWallets(dws || []);
    const ids = (dws || []).map((w: any) => w.user_id);
    if (ids.length) {
      const { data: ps } = await supabase.from("profiles").select("user_id,full_name").in("user_id", ids);
      const m: Record<string, string> = {};
      (ps || []).forEach((p: any) => { m[p.user_id] = p.full_name; });
      setProfiles(m);
    }
  };
  useEffect(() => { load(); }, []);

  const saveSettings = async () => {
    const { error } = await supabase.from("direct_referral_settings").update({
      enabled: s.enabled, global_mode: s.global_mode, global_value: Number(s.global_value),
      credit_on_activation: s.credit_on_activation, credit_on_order: s.credit_on_order,
    }).eq("id", s.id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else toast({ title: "Settings saved" });
  };

  const saveOverride = async (o: any) => {
    const { error } = await supabase.from("direct_referral_package_overrides").update({
      mode: o.mode, value: Number(o.value), enabled: o.enabled,
    }).eq("id", o.id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else { toast({ title: "Updated" }); load(); }
  };

  const adjust = async () => {
    const n = parseFloat(adjAmt);
    if (!n) { toast({ title: "Enter amount (negative for debit)", variant: "destructive" }); return; }
    const { error } = await supabase.rpc("admin_adjust_direct_wallet", {
      p_user_id: adjUser.user_id, p_amount: n, p_note: adjNote || "Admin adjustment",
    });
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else { toast({ title: "Adjusted" }); setAdjOpen(false); setAdjAmt(""); setAdjNote(""); load(); }
  };

  if (!s) return <AdminLayout><div className="p-8">Loading...</div></AdminLayout>;

  return (
    <AdminLayout>
      <div className="max-w-6xl mx-auto p-6 space-y-6">
        <h1 className="font-display text-2xl font-bold flex items-center gap-2">
          <Gift className="w-6 h-6 text-primary" /> Direct Referral System
        </h1>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><SettingsIcon className="w-4 h-4" /> Global Settings</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <Switch checked={s.enabled} onCheckedChange={v => setS({ ...s, enabled: v })} />
              <Label>Direct referral commission enabled</Label>
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <Label>Mode</Label>
                <Select value={s.global_mode} onValueChange={v => setS({ ...s, global_mode: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="flat">Flat ₹</SelectItem>
                    <SelectItem value="percent">% of package</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Value</Label>
                <Input type="number" value={s.global_value} onChange={e => setS({ ...s, global_value: e.target.value })} />
              </div>
            </div>
            <div className="flex flex-wrap gap-6">
              <label className="flex items-center gap-2"><Switch checked={s.credit_on_activation} onCheckedChange={v => setS({ ...s, credit_on_activation: v })} /> On member activation</label>
              <label className="flex items-center gap-2"><Switch checked={s.credit_on_order} onCheckedChange={v => setS({ ...s, credit_on_order: v })} /> On product order</label>
            </div>
            <Button onClick={saveSettings} className="btn-gold">Save Settings</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Per-Package Overrides</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Package</TableHead><TableHead>Mode</TableHead><TableHead>Value</TableHead><TableHead>Enabled</TableHead><TableHead></TableHead></TableRow></TableHeader>
              <TableBody>
                {overrides.map((o, idx) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-mono">{o.package_code}</TableCell>
                    <TableCell>
                      <Select value={o.mode} onValueChange={v => { const c = [...overrides]; c[idx].mode = v; setOverrides(c); }}>
                        <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="flat">Flat ₹</SelectItem>
                          <SelectItem value="percent">%</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell><Input type="number" className="w-32" value={o.value} onChange={e => { const c = [...overrides]; c[idx].value = e.target.value; setOverrides(c); }} /></TableCell>
                    <TableCell><Switch checked={o.enabled} onCheckedChange={v => { const c = [...overrides]; c[idx].enabled = v; setOverrides(c); }} /></TableCell>
                    <TableCell><Button size="sm" onClick={() => saveOverride(o)}>Save</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>User Direct Wallets (Top 200)</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>User</TableHead><TableHead className="text-right">Balance</TableHead><TableHead className="text-right">Earned</TableHead><TableHead className="text-right">Transferred</TableHead><TableHead></TableHead></TableRow></TableHeader>
              <TableBody>
                {wallets.map(w => (
                  <TableRow key={w.id}>
                    <TableCell>{profiles[w.user_id] || w.user_id.slice(0, 8)}</TableCell>
                    <TableCell className="text-right font-bold text-primary">₹{w.balance}</TableCell>
                    <TableCell className="text-right">₹{w.total_earned}</TableCell>
                    <TableCell className="text-right">₹{w.total_transferred}</TableCell>
                    <TableCell>
                      <Button size="sm" variant="outline" onClick={() => { setAdjUser(w); setAdjOpen(true); }}>
                        <Pencil className="w-3 h-3 mr-1" /> Adjust
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {wallets.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-6">No wallets yet</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Dialog open={adjOpen} onOpenChange={setAdjOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Adjust Wallet — {adjUser && (profiles[adjUser.user_id] || adjUser.user_id.slice(0, 8))}</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Amount (use negative for debit)</Label>
                <Input type="number" value={adjAmt} onChange={e => setAdjAmt(e.target.value)} placeholder="e.g. 500 or -200" />
              </div>
              <div>
                <Label>Note</Label>
                <Input value={adjNote} onChange={e => setAdjNote(e.target.value)} placeholder="Reason" />
              </div>
              <Button onClick={adjust} className="w-full btn-gold">Apply Adjustment</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
};

export default AdminDirectReferral;
