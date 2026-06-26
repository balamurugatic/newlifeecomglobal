import ServiceCenterLayout from "@/components/ServiceCenterLayout";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Wallet, TrendingUp, KeyRound, ArrowDownToLine, Lock } from "lucide-react";
import { toast } from "sonner";

type Wallet = {
  balance: number; total_earned: number; total_withdrawn: number;
  locked_amount: number; total_epins_used: number;
};
type Txn = any;

const fmt = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const ServiceCenterWallet = () => {
  const { user } = useAuth();
  const [centerId, setCenterId] = useState<string | null>(null);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [amount, setAmount] = useState("");
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    if (!user) return;
    const { data: sc } = await supabase.from("service_centers").select("id").eq("user_id", user.id).maybeSingle();
    if (!sc) return;
    setCenterId(sc.id);
    const [{ data: w }, { data: t }] = await Promise.all([
      supabase.from("service_center_wallets").select("*").eq("center_id", sc.id).maybeSingle(),
      supabase.from("service_center_wallet_transactions").select("*").eq("center_id", sc.id).order("created_at", { ascending: false }).limit(100),
    ]);
    setWallet((w as any) || { balance: 0, total_earned: 0, total_withdrawn: 0, locked_amount: 0, total_epins_used: 0 });
    setTxns(t || []);
  };

  useEffect(() => { load(); }, [user]);

  const available = (wallet?.balance || 0) - (wallet?.locked_amount || 0);

  const requestWithdrawal = async () => {
    const amt = Number(amount);
    if (!amt || amt <= 0) return toast.error("Enter a valid amount");
    if (amt > available) return toast.error("Amount exceeds available balance");
    setSubmitting(true);
    const { error } = await supabase.rpc("request_service_center_withdrawal", { p_amount: amt });
    setSubmitting(false);
    if (error) return toast.error(error.message);
    toast.success("Withdrawal requested");
    setAmount(""); setOpen(false); load();
  };

  return (
    <ServiceCenterLayout>
      <div className="p-4 md:p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold">Wallet</h1>
            <p className="text-sm text-muted-foreground">E-PIN commission earnings and withdrawals</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button><ArrowDownToLine className="w-4 h-4 mr-2" /> Request Withdrawal</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Request Withdrawal</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div className="text-sm text-muted-foreground">Available: <b className="text-foreground">{fmt(available)}</b></div>
                <div>
                  <Label>Amount (₹)</Label>
                  <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
                </div>
                <p className="text-xs text-muted-foreground">Requested amount will be locked until admin approves or rejects.</p>
              </div>
              <DialogFooter>
                <Button onClick={requestWithdrawal} disabled={submitting}>{submitting ? "Submitting..." : "Submit"}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground flex items-center gap-1"><Wallet className="w-4 h-4" /> Balance</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold">{fmt(wallet?.balance || 0)}</p></CardContent></Card>
          <Card className="border-primary/30"><CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground">Available</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold text-primary">{fmt(available)}</p></CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground flex items-center gap-1"><Lock className="w-4 h-4" /> Locked</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold">{fmt(wallet?.locked_amount || 0)}</p></CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground flex items-center gap-1"><TrendingUp className="w-4 h-4" /> Total Earned</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold">{fmt(wallet?.total_earned || 0)}</p></CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground">Total Withdrawn</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold">{fmt(wallet?.total_withdrawn || 0)}</p></CardContent></Card>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2"><KeyRound className="w-5 h-5" /> Wallet History</CardTitle>
            <Badge variant="outline">{wallet?.total_epins_used || 0} E-PINs Used</Badge>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead><TableHead>User</TableHead><TableHead>Member ID</TableHead><TableHead>Package</TableHead>
                  <TableHead>Source</TableHead><TableHead className="text-right">Amount</TableHead><TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {txns.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No transactions yet</TableCell></TableRow>
                ) : txns.map(t => (
                  <TableRow key={t.id}>
                    <TableCell className="text-xs">{new Date(t.created_at).toLocaleString()}</TableCell>
                    <TableCell>{t.related_user_name || "—"}</TableCell>
                    <TableCell className="font-mono text-xs">{t.related_member_code || "—"}</TableCell>
                    <TableCell><Badge variant="outline">{t.related_package || "—"}</Badge></TableCell>
                    <TableCell className="text-xs capitalize">{t.source.replace(/_/g," ")}</TableCell>
                    <TableCell className={`text-right font-semibold ${t.direction === "credit" ? "text-green-600" : "text-destructive"}`}>
                      {t.direction === "credit" ? "+" : "-"}{fmt(t.amount)}
                    </TableCell>
                    <TableCell><Badge variant={t.direction === "credit" ? "default" : "secondary"} className="capitalize">{t.direction}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </ServiceCenterLayout>
  );
};

export default ServiceCenterWallet;
