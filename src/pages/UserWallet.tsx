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
    const [{ data: w }, { data: wd }, { data: k }, { data: b }, { data: m }, { data: s }] = await Promise.all([
      supabase.from("wallets").select("balance, total_earned, total_withdrawn").eq("user_id", user.id).single(),
      supabase.from("withdrawal_requests").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
      supabase.from("user_kyc").select("status").eq("user_id", user.id).maybeSingle(),
      supabase.from("user_bank_details").select("status").eq("user_id", user.id).maybeSingle(),
      supabase.from("mlm_members").select("*").eq("user_id", user.id).maybeSingle(),
      supabase.from("mlm_settings").select("setting_key, setting_value"),
    ]);
    if (w) setWallet(w);
    setWithdrawals(wd || []);
    if (k) setKycStatus(k.status);
    if (b) setBankStatus(b.status);
    setMember(m);
    const map: Record<string, string> = {};
    (s || []).forEach((r: any) => { map[r.setting_key] = r.setting_value; });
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
              <p className="text-3xl font-bold text-primary">₹{wallet.balance}</p>
              <p className="text-xs text-muted-foreground">Available Balance</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 text-center">
              <p className="text-2xl font-bold text-foreground">₹{wallet.total_earned}</p>
              <p className="text-xs text-muted-foreground">Total Earned</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 text-center">
              <p className="text-2xl font-bold text-foreground">₹{wallet.total_withdrawn}</p>
              <p className="text-xs text-muted-foreground">Total Withdrawn</p>
            </CardContent>
          </Card>
        </div>

        {member && (() => {
          const matchIncome = Number(settings.match_income || 300);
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
          const leftBV = Number(member.total_left_bv || 0) + Number(member.carry_forward_left_bv || 0);
          const rightBV = Number(member.total_right_bv || 0) + Number(member.carry_forward_right_bv || 0);
          const possiblePairs = Math.floor(Math.min(leftBV, rightBV) / 5000);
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
                    <p className="text-[10px] text-muted-foreground">5000 BV : 5000 BV</p>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/40">
                    <p className="text-[10px] text-muted-foreground uppercase">Total Pairs</p>
                    <p className="text-lg font-bold">{member.total_pairs || 0}</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-2 border-t border-border">
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase">Left BV</p>
                    <p className="text-sm font-semibold">{leftBV.toLocaleString("en-IN")}</p>
                    <p className="text-[10px] text-muted-foreground">CF: {Number(member.carry_forward_left_bv || 0)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase">Right BV</p>
                    <p className="text-sm font-semibold">{rightBV.toLocaleString("en-IN")}</p>
                    <p className="text-[10px] text-muted-foreground">CF: {Number(member.carry_forward_right_bv || 0)}</p>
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
