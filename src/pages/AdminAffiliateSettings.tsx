import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Settings, Gift, Loader2 } from "lucide-react";
import { toast } from "sonner";

const AdminAffiliateSettings = () => {
  const [settings, setSettings] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [txns, setTxns] = useState<any[]>([]);

  const load = async () => {
    const [{ data: s }, { data: t }] = await Promise.all([
      supabase.from("affiliate_settings").select("*").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
      supabase.from("affiliate_wallet_transactions").select("*").order("created_at", { ascending: false }).limit(200),
    ]);
    setSettings(s || { enabled: true, default_percent: 5, min_transfer: 100, cookie_days: 30 });
    setTxns(t || []);
  };
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    const payload = {
      enabled: settings.enabled,
      default_percent: Number(settings.default_percent),
      min_transfer: Number(settings.min_transfer),
      cookie_days: Number(settings.cookie_days),
      updated_at: new Date().toISOString(),
    };
    const { error } = settings.id
      ? await supabase.from("affiliate_settings").update(payload).eq("id", settings.id)
      : await supabase.from("affiliate_settings").insert(payload);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Settings saved");
    load();
  };

  return (
    <UserDashboardLayout>
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        <h1 className="font-display text-2xl font-bold flex items-center gap-2">
          <Gift className="w-6 h-6 text-primary" /> Product Affiliate Settings
        </h1>

        <Card>
          <CardContent className="p-5 space-y-4">
            <h2 className="font-semibold flex items-center gap-2"><Settings className="w-4 h-4" /> Global Defaults</h2>
            {settings && (
              <>
                <div className="flex items-center justify-between">
                  <Label>Affiliate program enabled</Label>
                  <Switch checked={!!settings.enabled} onCheckedChange={(v) => setSettings({ ...settings, enabled: v })} />
                </div>
                <div className="grid sm:grid-cols-3 gap-3">
                  <div><Label>Default commission %</Label><Input type="number" value={settings.default_percent} onChange={(e) => setSettings({ ...settings, default_percent: e.target.value })} /></div>
                  <div><Label>Min. transfer (₹)</Label><Input type="number" value={settings.min_transfer} onChange={(e) => setSettings({ ...settings, min_transfer: e.target.value })} /></div>
                  <div><Label>Cookie days</Label><Input type="number" value={settings.cookie_days} onChange={(e) => setSettings({ ...settings, cookie_days: e.target.value })} /></div>
                </div>
                <Button onClick={save} disabled={saving} className="btn-gold rounded-full">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Settings"}
                </Button>
                <p className="text-xs text-muted-foreground">Per-product commission % is set on each product in the Products editor.</p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <h2 className="font-semibold mb-3">Recent Affiliate Transactions</h2>
            {txns.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground text-sm">No transactions yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow><TableHead>Date</TableHead><TableHead>User</TableHead><TableHead>Description</TableHead><TableHead className="text-right">Amount</TableHead><TableHead>Type</TableHead></TableRow>
                  </TableHeader>
                  <TableBody>
                    {txns.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell className="text-xs">{new Date(t.created_at).toLocaleString()}</TableCell>
                        <TableCell className="text-xs font-mono">{String(t.user_id).slice(0, 8)}</TableCell>
                        <TableCell className="text-xs">{t.description || "—"}</TableCell>
                        <TableCell className={`text-right font-bold ${t.direction === "credit" ? "text-primary" : "text-muted-foreground"}`}>
                          {t.direction === "credit" ? "+" : "−"}₹{Number(t.amount).toFixed(2)}
                        </TableCell>
                        <TableCell className="text-xs capitalize">{t.direction}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </UserDashboardLayout>
  );
};

export default AdminAffiliateSettings;
