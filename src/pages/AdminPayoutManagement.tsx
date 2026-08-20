import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import PayoutStatusBadge from "@/components/payout/PayoutStatusBadge";
import PayoutTimeline from "@/components/payout/PayoutTimeline";
import { useToast } from "@/hooks/use-toast";
import { Wallet, Play, CheckCircle, XCircle, Ban, Download, RefreshCw, Settings, MessageCircle } from "lucide-react";

type Payout = {
  id: string; user_id: string; amount: number; status: string; week_tag: string;
  is_auto: boolean; transaction_id: string | null; failure_reason: string | null;
  receipt_path: string | null; bank_name: string | null; upi_id: string | null;
  account_number: string | null; created_at: string; paid_at: string | null;
  reviewed_at: string | null; processed_at: string | null;
};

const AdminPayoutManagement = () => {
  const { toast } = useToast();
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [profiles, setProfiles] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("manual_review");
  const [running, setRunning] = useState(false);
  const [settings, setSettings] = useState<any>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const [mobiles, setMobiles] = useState<Record<string, string>>({});

  const fetchAll = async () => {
    setLoading(true);
    const [{ data: p }, { data: pr }, { data: s }] = await Promise.all([
      supabase.from("payout_requests").select("*").order("created_at", { ascending: false }),
      supabase.from("profiles").select("user_id, full_name, mobile"),
      supabase.from("payout_settings").select("*").limit(1).maybeSingle(),
    ]);
    setPayouts(p || []);
    const m: Record<string, string> = {};
    const mob: Record<string, string> = {};
    (pr || []).forEach(p => { m[p.user_id] = p.full_name; if (p.mobile) mob[p.user_id] = p.mobile; });
    setProfiles(m);
    setMobiles(mob);
    setSettings(s);
    setLoading(false);
  };

  const shareWhatsApp = async (p: Payout) => {
    const name = profiles[p.user_id] ?? "Distributor";
    const mobile = mobiles[p.user_id]?.replace(/\D/g, "");
    let receiptLink = "";
    if (p.receipt_path) {
      const { data } = await supabase.storage.from("payout-receipts").createSignedUrl(p.receipt_path, 60 * 60 * 24 * 7);
      receiptLink = data?.signedUrl ?? "";
    }
    const msg =
      `Hi ${name},\n\n` +
      `₹${Number(p.amount).toLocaleString("en-IN")} credited successfully.\n` +
      `Txn ID: ${p.transaction_id ?? "—"}\n` +
      `Date: ${new Date(p.paid_at ?? p.created_at).toLocaleDateString("en-IN")}\n` +
      (receiptLink ? `Download receipt: ${receiptLink}\n\n` : `\n`) +
      `- NewLife Team`;
    const target = mobile ? (mobile.startsWith("91") ? mobile : `91${mobile}`) : "";
    window.open(`https://wa.me/${target}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  useEffect(() => { fetchAll(); }, []);

  const runWeekly = async () => {
    setRunning(true);
    const { data, error } = await supabase.functions.invoke("process-weekly-payouts");
    setRunning(false);
    if (error) toast({ title: "Failed", description: error.message, variant: "destructive" });
    else { toast({ title: "Cycle complete", description: `Created ${data?.created ?? 0} payouts` }); fetchAll(); }
  };

  const approveOne = async (id: string) => {
    const { error } = await supabase.functions.invoke("execute-payout", { body: { payout_request_id: id } });
    if (error) toast({ title: "Failed", description: error.message, variant: "destructive" });
    else { toast({ title: "Payout executed" }); fetchAll(); }
  };

  const rejectOne = async (id: string, p: Payout) => {
    if (p.status === "rejected" || p.status === "paid") {
      toast({ title: "Already processed", description: `Status: ${p.status}`, variant: "destructive" });
      return;
    }
    // Refund once only, then re-derive the wallet from actual credited earnings
    const { data: fresh } = await supabase
      .from("payout_requests").select("wallet_refunded").eq("id", id).maybeSingle();
    if (!fresh?.wallet_refunded) {
      await supabase.from("payout_requests").update({ wallet_refunded: true })
        .eq("id", id).eq("wallet_refunded", false);
    }
    await supabase.from("payout_requests").update({ status: "rejected" }).eq("id", id);
    await supabase.rpc("recalc_main_wallet", { p_user_id: p.user_id });
    await supabase.from("payout_logs").insert({
      payout_request_id: id, user_id: p.user_id, action: "admin_action",
      to_status: "rejected", details: { refunded: fresh?.wallet_refunded ? 0 : p.amount },
    });
    toast({ title: "Rejected & wallet restored" });
    fetchAll();
  };


  const blockUser = async (userId: string) => {
    const reason = prompt("Reason to block user?");
    if (!reason) return;
    await supabase.from("fraud_flags").upsert({ user_id: userId, is_blocked: true, reason });
    toast({ title: "User blocked" });
  };

  const downloadReceipt = async (path: string) => {
    const { data } = await supabase.storage.from("payout-receipts").createSignedUrl(path, 60);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
  };

  const saveSettings = async () => {
    setSavingSettings(true);
    await supabase.from("payout_settings").update({
      min_payout_amount: settings.min_payout_amount,
      auto_payout_enabled: settings.auto_payout_enabled,
      payout_day_of_week: settings.payout_day_of_week,
      manual_review_threshold: settings.manual_review_threshold,
    }).eq("id", settings.id);
    setSavingSettings(false);
    toast({ title: "Settings saved" });
  };

  const filtered = (status: string) => payouts.filter(p => status === "all" ? true : p.status === status);
  const totalPaid = payouts.filter(p => p.status === "paid").reduce((s, p) => s + Number(p.amount), 0);
  const pendingReview = payouts.filter(p => p.status === "manual_review").length;

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="font-display text-2xl font-bold flex items-center gap-2"><Wallet className="w-6 h-6" /> Payout Management</h1>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={fetchAll}><RefreshCw className="w-3 h-3 mr-1" />Refresh</Button>
            <Button onClick={runWeekly} disabled={running} className="btn-gold rounded-full">
              <Play className="w-3 h-3 mr-1" />{running ? "Running..." : "Run Weekly Cycle"}
            </Button>
          </div>
        </div>

        <div className="grid sm:grid-cols-4 gap-3">
          <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold">{payouts.length}</p><p className="text-xs text-muted-foreground">Total Payouts</p></CardContent></Card>
          <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold text-yellow-600">{pendingReview}</p><p className="text-xs text-muted-foreground">Manual Review</p></CardContent></Card>
          <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold text-green-600">₹{totalPaid.toLocaleString("en-IN")}</p><p className="text-xs text-muted-foreground">Total Paid</p></CardContent></Card>
          <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold text-destructive">{payouts.filter(p => p.status === "failed").length}</p><p className="text-xs text-muted-foreground">Failed</p></CardContent></Card>
        </div>

        {settings && (
          <Card>
            <CardContent className="p-4 space-y-3">
              <h3 className="font-semibold flex items-center gap-2"><Settings className="w-4 h-4" /> Settings</h3>
              <div className="grid sm:grid-cols-4 gap-3">
                <div><Label className="text-xs">Min Payout (₹)</Label><Input type="number" value={settings.min_payout_amount} onChange={e => setSettings({ ...settings, min_payout_amount: Number(e.target.value) })} /></div>
                <div><Label className="text-xs">Manual Review Threshold</Label><Input type="number" value={settings.manual_review_threshold} onChange={e => setSettings({ ...settings, manual_review_threshold: Number(e.target.value) })} /></div>
                <div><Label className="text-xs">Payout Day (0=Sun)</Label><Input type="number" min={0} max={6} value={settings.payout_day_of_week} onChange={e => setSettings({ ...settings, payout_day_of_week: Number(e.target.value) })} /></div>
                <div className="flex items-center gap-2 pt-5"><Switch checked={settings.auto_payout_enabled} onCheckedChange={v => setSettings({ ...settings, auto_payout_enabled: v })} /><Label className="text-xs">Auto Payout Enabled</Label></div>
              </div>
              <Button size="sm" onClick={saveSettings} disabled={savingSettings}>{savingSettings ? "Saving..." : "Save Settings"}</Button>
            </CardContent>
          </Card>
        )}

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="manual_review">Pending Approval ({pendingReview})</TabsTrigger>
            <TabsTrigger value="pending">Eligible ({payouts.filter(p => p.status === "pending").length})</TabsTrigger>
            <TabsTrigger value="processing">Processing ({payouts.filter(p => p.status === "processing").length})</TabsTrigger>
            <TabsTrigger value="paid">Paid ({payouts.filter(p => p.status === "paid").length})</TabsTrigger>
            <TabsTrigger value="failed">Failed ({payouts.filter(p => p.status === "failed").length})</TabsTrigger>
            <TabsTrigger value="rejected">Rejected ({payouts.filter(p => p.status === "rejected").length})</TabsTrigger>
            <TabsTrigger value="all">All ({payouts.length})</TabsTrigger>
          </TabsList>
          {["manual_review", "pending", "processing", "paid", "failed", "rejected", "all"].map(s => (
            <TabsContent key={s} value={s} className="space-y-2 mt-3">
              {loading ? <p className="text-center py-8 text-muted-foreground">Loading...</p>
                : filtered(s).length === 0 ? <p className="text-center py-8 text-muted-foreground">No payouts</p>
                : filtered(s).map(p => (
                  <Card key={p.id}>
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-semibold">{profiles[p.user_id] ?? "Unknown"}</p>
                            <PayoutStatusBadge status={p.status} />
                            {p.is_auto && <Badge variant="outline" className="text-[9px]">AUTO</Badge>}
                          </div>
                          <p className="text-[10px] text-muted-foreground">
                            Week {p.week_tag} • {p.upi_id ? `UPI: ${p.upi_id}` : `${p.bank_name} - ****${p.account_number?.slice(-4)}`}
                            {p.transaction_id && ` • TXN: ${p.transaction_id}`}
                          </p>
                          {p.failure_reason && <p className="text-[10px] text-destructive">{p.failure_reason}</p>}
                        </div>
                        <div className="flex items-center gap-2">
                          <p className="text-lg font-bold text-primary">₹{Number(p.amount).toLocaleString("en-IN")}</p>
                          {p.status === "manual_review" && (
                            <>
                              <Button size="sm" onClick={() => approveOne(p.id)}><CheckCircle className="w-3 h-3 mr-1" />Approve</Button>
                              <Button size="sm" variant="destructive" onClick={() => rejectOne(p.id, p)}><XCircle className="w-3 h-3 mr-1" />Reject</Button>
                            </>
                          )}
                          {p.receipt_path && (
                            <Button size="sm" variant="outline" onClick={() => downloadReceipt(p.receipt_path!)} title="Download receipt"><Download className="w-3 h-3" /></Button>
                          )}
                          {p.status === "paid" && (
                            <Button size="sm" variant="outline" className="text-green-700 border-green-500/40 hover:bg-green-500/10" onClick={() => shareWhatsApp(p)} title="Notify user on WhatsApp">
                              <MessageCircle className="w-3 h-3" />
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" onClick={() => blockUser(p.user_id)} title="Block user"><Ban className="w-3 h-3" /></Button>
                        </div>
                      </div>
                      <div className="pt-2 border-t border-border">
                        <PayoutTimeline payout={p} />
                      </div>
                    </CardContent>
                  </Card>
                ))}
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </AdminLayout>
  );
};

export default AdminPayoutManagement;
