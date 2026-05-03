import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Gift, ArrowRightLeft, Users, IndianRupee } from "lucide-react";
import AffiliateLinkCard from "@/components/user/AffiliateLinkCard";

type DW = { balance: number; total_earned: number; total_transferred: number };
type Txn = {
  id: string; amount: number; direction: string; event_type: string;
  description: string | null; created_at: string; package_type: string | null;
  referred_user_id: string | null;
};

const UserDirectWallet = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [wallet, setWallet] = useState<DW>({ balance: 0, total_earned: 0, total_transferred: 0 });
  const [txns, setTxns] = useState<Txn[]>([]);
  const [refMap, setRefMap] = useState<Record<string, string>>({});
  const [amount, setAmount] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    if (!user) return;
    const [{ data: w }, { data: t }] = await Promise.all([
      supabase.from("direct_wallets").select("balance,total_earned,total_transferred").eq("user_id", user.id).maybeSingle(),
      supabase.from("direct_wallet_transactions").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100),
    ]);
    if (w) setWallet(w as DW);
    setTxns((t || []) as Txn[]);
    const ids = Array.from(new Set((t || []).map((x: any) => x.referred_user_id).filter(Boolean)));
    if (ids.length) {
      const { data: profiles } = await supabase.from("profiles").select("user_id,full_name").in("user_id", ids);
      const m: Record<string, string> = {};
      (profiles || []).forEach((p: any) => { m[p.user_id] = p.full_name; });
      setRefMap(m);
    }
  };

  useEffect(() => { load(); }, [user]);

  const transfer = async () => {
    const n = parseFloat(amount);
    if (!n || n <= 0 || n > wallet.balance) { toast({ title: "Invalid amount", variant: "destructive" }); return; }
    setBusy(true);
    const { error } = await supabase.rpc("transfer_direct_to_main", { p_amount: n });
    setBusy(false);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Transferred to main wallet" });
    setOpen(false); setAmount(""); load();
  };

  return (
    <UserDashboardLayout>
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <Gift className="w-6 h-6 text-primary" /> Affiliate Wallet
          </h1>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="btn-gold rounded-full" disabled={wallet.balance <= 0}>
                <ArrowRightLeft className="w-4 h-4 mr-1" /> Transfer to Main Wallet
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Transfer to Main Wallet</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <p className="text-xs text-muted-foreground">Available: ₹{wallet.balance}</p>
                <div>
                  <Label>Amount (₹)</Label>
                  <Input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="Enter amount" />
                </div>
                <Button onClick={transfer} disabled={busy} className="w-full btn-gold">
                  {busy ? "Processing..." : "Transfer"}
                </Button>
                <p className="text-[11px] text-muted-foreground">Funds move to your main wallet, where you can request withdrawal (KYC + bank approval required).</p>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <AffiliateLinkCard />

        <div className="grid sm:grid-cols-3 gap-4">
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="p-5 text-center">
              <IndianRupee className="w-6 h-6 mx-auto mb-1 text-primary" />
              <p className="text-3xl font-bold text-primary">₹{wallet.balance}</p>
              <p className="text-xs text-muted-foreground">Available Balance</p>
            </CardContent>
          </Card>
          <Card><CardContent className="p-5 text-center">
            <p className="text-2xl font-bold">₹{wallet.total_earned}</p>
            <p className="text-xs text-muted-foreground">Total Earned</p>
          </CardContent></Card>
          <Card><CardContent className="p-5 text-center">
            <p className="text-2xl font-bold">₹{wallet.total_transferred}</p>
            <p className="text-xs text-muted-foreground">Transferred to Main</p>
          </CardContent></Card>
        </div>

        <Card>
          <CardContent className="p-4">
            <h2 className="font-display font-bold mb-3 flex items-center gap-2"><Users className="w-4 h-4" /> Transaction History</h2>
            {txns.length === 0 ? (
              <p className="text-center py-6 text-muted-foreground">No transactions yet. Refer new members to start earning!</p>
            ) : (
              <div className="space-y-2">
                {txns.map(t => (
                  <div key={t.id} className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50 border border-border/40">
                    <div>
                      <p className="text-sm font-semibold">
                        {t.event_type.replace(/_/g, " ")}
                        {t.referred_user_id && refMap[t.referred_user_id] && <span className="text-muted-foreground font-normal"> · {refMap[t.referred_user_id]}</span>}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {t.package_type ? `Pkg ${t.package_type} · ` : ""}{new Date(t.created_at).toLocaleString()}
                      </p>
                      {t.description && <p className="text-[11px] text-muted-foreground italic">{t.description}</p>}
                    </div>
                    <div className="text-right">
                      <p className={`font-bold ${t.direction === "credit" ? "text-primary" : "text-destructive"}`}>
                        {t.direction === "credit" ? "+" : "-"}₹{t.amount}
                      </p>
                      <Badge variant="secondary" className="text-[10px]">{t.direction}</Badge>
                    </div>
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

export default UserDirectWallet;
