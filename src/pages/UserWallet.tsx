import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Wallet, ArrowUpRight, IndianRupee, Clock, Lock, AlertCircle, GitMerge, Zap, ShieldCheck, Landmark } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

type WalletData = {
  balance: number;
  total_earned: number;
  total_withdrawn: number;
};

type Withdrawal = {
  id: string;
  amount: number;
  status: string;
  bank_name: string | null;
  upi_id: string | null;
  admin_notes: string | null;
  created_at: string;
};

const UserWallet = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [wallet, setWallet] = useState<WalletData>({ balance: 0, total_earned: 0, total_withdrawn: 0 });
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ amount: "", bank_name: "", account_number: "", ifsc_code: "", upi_id: "" });
  const [submitting, setSubmitting] = useState(false);
  const [kycStatus, setKycStatus] = useState<string>("not_submitted");
  const [bankStatus, setBankStatus] = useState<string>("not_submitted");
  const [member, setMember] = useState<any>(null);
  const [settings, setSettings] = useState<Record<string, string>>({});

  const fetchData = async () => {
    if (!user) return;
    setLoading(true);
    const [{ data: w }, { data: wd }, { data: k }, { data: b }, { data: m }, { data: s }, { data: cs }] = await Promise.all([
      supabase.from("wallets").select("balance, total_earned, total_withdrawn").eq("user_id", user.id).single(),
      supabase.from("withdrawal_requests").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
      supabase.from("user_kyc").select("status").eq("user_id", user.id).maybeSingle(),
      supabase.from("user_bank_details").select("status").eq("user_id", user.id).maybeSingle(),
      supabase.from("mlm_members").select("*").eq("user_id", user.id).maybeSingle(),
      supabase.from("mlm_settings").select("setting_key, setting_value"),
      supabase.from("mlm_commission_settings").select("admin_charge_percent, tds_percent, repurchase_deduct_percent").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    if (w) setWallet(w);
    setWithdrawals(wd || []);
    if (k) setKycStatus(k.status);
    if (b) setBankStatus(b.status);
    setMember(m);
    const map: Record<string, string> = {};
    (s || []).forEach((r: any) => { map[r.setting_key] = r.setting_value; });
    if (cs) {
      map.admin_charge_percent = String(cs.admin_charge_percent);
      map.tds_percent = String(cs.tds_percent);
      map.repurchase_deduct_percent = String(cs.repurchase_deduct_percent);
    }
    setSettings(map);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [user]);

  const canWithdraw = kycStatus === "approved" && bankStatus === "approved";

  const handleWithdraw = async () => {
    const amount = parseFloat(form.amount);
    if (!amount || amount <= 0 || amount > wallet.balance) {
      toast({ title: "Invalid amount", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.from("withdrawal_requests").insert({
      user_id: user!.id,
      amount,
      bank_name: form.bank_name || null,
      account_number: form.account_number || null,
      ifsc_code: form.ifsc_code || null,
      upi_id: form.upi_id || null,
    });
    setSubmitting(false);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Withdrawal requested!" });
      setDialogOpen(false);
      setForm({ amount: "", bank_name: "", account_number: "", ifsc_code: "", upi_id: "" });
      fetchData();
    }
  };

  const statusColors: Record<string, string> = { pending: "secondary", approved: "default", rejected: "destructive", paid: "default" };

  return (
    <UserDashboardLayout>
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
            <Wallet className="w-6 h-6" /> My Wallet
          </h1>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="btn-gold rounded-full" disabled={!canWithdraw}>
                {!canWithdraw && <Lock className="w-4 h-4 mr-1" />}
                {canWithdraw && <ArrowUpRight className="w-4 h-4 mr-1" />}
                Withdraw
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Request Withdrawal</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label className="text-xs">Amount (₹)</Label>
                  <Input type="number" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} placeholder="Enter amount" />
                  <p className="text-[10px] text-muted-foreground mt-1">Available: ₹{wallet.balance}</p>
                </div>
                <div>
                  <Label className="text-xs">UPI ID</Label>
                  <Input value={form.upi_id} onChange={e => setForm({ ...form, upi_id: e.target.value })} placeholder="yourname@upi" />
                </div>
                <p className="text-xs text-muted-foreground font-semibold">OR Bank Transfer</p>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label className="text-xs">Bank Name</Label><Input value={form.bank_name} onChange={e => setForm({ ...form, bank_name: e.target.value })} /></div>
                  <div><Label className="text-xs">Account No</Label><Input value={form.account_number} onChange={e => setForm({ ...form, account_number: e.target.value })} /></div>
                  <div><Label className="text-xs">IFSC Code</Label><Input value={form.ifsc_code} onChange={e => setForm({ ...form, ifsc_code: e.target.value })} /></div>
                </div>
                <Button onClick={handleWithdraw} disabled={submitting} className="w-full btn-gold">
                  {submitting ? "Submitting..." : "Submit Request"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {!canWithdraw && (
          <Card className="border-yellow-500/30 bg-yellow-500/5">
            <CardContent className="p-4 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1 text-sm">
                <p className="font-semibold text-yellow-700 dark:text-yellow-400">Withdrawals Locked</p>
                <p className="text-xs text-muted-foreground mt-1">Complete the following before requesting a withdrawal:</p>
                <ul className="text-xs mt-2 space-y-1">
                  {kycStatus !== "approved" && (
                    <li>• KYC: <Link to="/dashboard/kyc" className="underline text-primary">Complete KYC</Link> (status: {kycStatus.replace("_", " ")})</li>
                  )}
                  {bankStatus !== "approved" && (
                    <li>• Bank: <Link to="/dashboard/bank" className="underline text-primary">Add Bank Details</Link> (status: {bankStatus.replace("_", " ")})</li>
                  )}
                </ul>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid sm:grid-cols-3 gap-4">
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="p-5 text-center">
              <IndianRupee className="w-6 h-6 mx-auto mb-1 text-primary" />
              <p className="text-3xl font-bold text-primary">₹{Number(wallet.balance).toFixed(2)}</p>
              <p className="text-xs text-muted-foreground">Available Balance (after deductions)</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 text-center">
              <p className="text-2xl font-bold text-foreground">₹{Number(wallet.total_earned).toFixed(2)}</p>
              <p className="text-xs text-muted-foreground">Gross Earned</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 text-center">
              <p className="text-2xl font-bold text-foreground">₹{Number(wallet.total_withdrawn).toFixed(2)}</p>
              <p className="text-xs text-muted-foreground">Total Withdrawn</p>
            </CardContent>
          </Card>
        </div>

        {(() => {
          const adminPct = Number(settings.admin_charge_percent || 5);
          const tdsPct = Number(settings.tds_percent || 2);
          const repPct = Number(settings.repurchase_deduct_percent || 3);
          const gross = Number(wallet.total_earned || 0);
          const adminCut = (gross * adminPct) / 100;
          const tdsCut = (gross * tdsPct) / 100;
          const repCut = (gross * repPct) / 100;
          const net = Math.max(0, gross - adminCut - tdsCut - repCut);
          return (
            <Card>
              <CardContent className="p-5 space-y-3">
                <p className="text-sm font-semibold flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-primary" /> How your balance is calculated</p>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs">
                  <div className="p-2 rounded-md bg-muted/50"><p className="text-muted-foreground">Gross</p><p className="font-bold text-sm">₹{gross.toFixed(0)}</p></div>
                  <div className="p-2 rounded-md bg-muted/50"><p className="text-muted-foreground">Admin {adminPct}%</p><p className="font-bold text-sm text-red-600">−₹{adminCut.toFixed(0)}</p></div>
                  <div className="p-2 rounded-md bg-muted/50"><p className="text-muted-foreground">TDS {tdsPct}%</p><p className="font-bold text-sm text-red-600">−₹{tdsCut.toFixed(0)}</p></div>
                  <div className="p-2 rounded-md bg-muted/50"><p className="text-muted-foreground">Repurchase {repPct}%</p><p className="font-bold text-sm text-amber-600">−₹{repCut.toFixed(0)}</p></div>
                  <div className="p-2 rounded-md bg-primary text-primary-foreground"><p className="opacity-80">Net</p><p className="font-bold text-sm">₹{net.toFixed(0)}</p></div>
                </div>
                <p className="text-[10px] text-muted-foreground">Repurchase amount moves to your Repurchase Wallet. TDS & Admin charge are non-refundable.</p>
              </CardContent>
            </Card>
          );
        })()}

        {member && (() => {
          const matchIncome = Number(settings.match_income || 500);
          const rank = member.rank || "Starter";
          const dailyCap = Number(settings[`daily_cap_${rank}`] ?? settings.daily_cap ?? 5000);
          const weeklyCap = Number(settings[`weekly_cap_${rank}`] ?? settings.weekly_cap ?? dailyCap * 5);
          const today = new Date().toISOString().slice(0, 10);
          const isToday = member.last_income_date === today;
          const todayIncome = isToday ? Number(member.daily_income || 0) : 0;
          const todayPairs = isToday ? Number(member.today_pairs || 0) : 0;
          const weekTag = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
          const isThisWeek = !!member.last_income_week; // server-side managed; trust counter
          const weekIncome = isThisWeek ? Number(member.weekly_income || 0) : 0;
          const dailyRemaining = Math.max(dailyCap - todayIncome, 0);
          const weeklyRemaining = Math.max(weeklyCap - weekIncome, 0);
          const leftCount  = Number((member as any).left_active_count || 0);
          const rightCount = Number((member as any).right_active_count || 0);
          const possiblePairs = Math.min(leftCount, rightCount) - Number((member as any).total_matched_pairs || 0);
          const eligible = kycStatus === "approved" && bankStatus === "approved" && member.status === "active";
          const dailyPct = Math.min(100, Math.round((todayIncome / Math.max(dailyCap,1)) * 100));
          const weeklyPct = Math.min(100, Math.round((weekIncome / Math.max(weeklyCap,1)) * 100));
          return (
            <Card className="border-primary/20">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display font-bold text-foreground flex items-center gap-2">
                    <GitMerge className="w-5 h-5 text-primary" /> Pair Commission & Income Ceilings
                  </h2>
                  <Badge variant={eligible ? "default" : "secondary"} className="gap-1">
                    {eligible ? <ShieldCheck className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                    {eligible ? "Eligible" : "Not Eligible"}
                  </Badge>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 space-y-1">
                    <div className="flex justify-between text-[10px] uppercase text-muted-foreground">
                      <span>Today's Income</span><span>{rank} cap</span>
                    </div>
                    <div className="flex items-end justify-between">
                      <p className="text-xl font-bold text-primary">₹{todayIncome.toLocaleString("en-IN")}</p>
                      <p className="text-xs text-muted-foreground">/ ₹{dailyCap.toLocaleString("en-IN")}</p>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary transition-all" style={{ width: `${dailyPct}%` }} />
                    </div>
                    <p className="text-[10px] text-muted-foreground">Remaining today: ₹{dailyRemaining.toLocaleString("en-IN")}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-accent/5 border border-accent/20 space-y-1">
                    <div className="flex justify-between text-[10px] uppercase text-muted-foreground">
                      <span>This Week</span><span>{rank} weekly cap</span>
                    </div>
                    <div className="flex items-end justify-between">
                      <p className="text-xl font-bold">₹{weekIncome.toLocaleString("en-IN")}</p>
                      <p className="text-xs text-muted-foreground">/ ₹{weeklyCap.toLocaleString("en-IN")}</p>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-accent transition-all" style={{ width: `${weeklyPct}%` }} />
                    </div>
                    <p className="text-[10px] text-muted-foreground">Remaining this week: ₹{weeklyRemaining.toLocaleString("en-IN")}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-lg bg-muted/40">
                    <p className="text-[10px] text-muted-foreground uppercase">Today's Pairs</p>
                    <p className="text-lg font-bold text-primary">{todayPairs}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/40">
                    <p className="text-[10px] text-muted-foreground uppercase">₹ per Pair</p>
                    <p className="text-lg font-bold">₹{matchIncome}</p>
                    <p className="text-[10px] text-muted-foreground">100 PV Left + 100 PV Right = 1 Pair</p>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/40">
                    <p className="text-[10px] text-muted-foreground uppercase">Total Pairs</p>
                    <p className="text-lg font-bold">{member.total_pairs || 0}</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-2 border-t border-border">
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase">Left Members</p>
                    <p className="text-sm font-semibold">{leftCount}</p>
                    <p className="text-[10px] text-muted-foreground">CF: {Number((member as any).cf_left_count || 0)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase">Right Members</p>
                    <p className="text-sm font-semibold">{rightCount}</p>
                    <p className="text-[10px] text-muted-foreground">CF: {Number((member as any).cf_right_count || 0)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase">Pending Pairs</p>
                    <p className="text-sm font-semibold flex items-center gap-1">
                      <Zap className="w-3 h-3 text-yellow-500" /> {possiblePairs}
                    </p>
                    <p className="text-[10px] text-muted-foreground">≈ ₹{(possiblePairs * matchIncome).toLocaleString("en-IN")}</p>
                  </div>
                </div>

                {!eligible && (
                  <div className="text-xs text-muted-foreground bg-yellow-500/5 border border-yellow-500/20 rounded-lg p-2 space-y-1">
                    {kycStatus !== "approved" && <p>• KYC not approved</p>}
                    {bankStatus !== "approved" && <p>• Bank details not approved</p>}
                    {member.status !== "active" && <p>• Member account not active</p>}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })()}

        <Card>
          <CardContent className="p-4">
            <h2 className="font-display font-bold text-foreground mb-3">Withdrawal History</h2>
            {loading ? (
              <p className="text-center py-6 text-muted-foreground">Loading...</p>
            ) : withdrawals.length === 0 ? (
              <p className="text-center py-6 text-muted-foreground">No withdrawal requests yet</p>
            ) : (
              <div className="space-y-2">
                {withdrawals.map(w => (
                  <div key={w.id} className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50">
                    <div className="flex items-center gap-3">
                      <Clock className="w-4 h-4 text-muted-foreground" />
                      <div>
                        <p className="text-sm font-semibold">₹{w.amount}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {w.upi_id ? `UPI: ${w.upi_id}` : w.bank_name || "Bank"} • {new Date(w.created_at).toLocaleDateString()}
                        </p>
                        {w.admin_notes && <p className="text-[10px] text-muted-foreground italic">{w.admin_notes}</p>}
                      </div>
                    </div>
                    <Badge variant={statusColors[w.status] as any}>{w.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </UserDashboardLayout>
  );
};

export default UserWallet;
