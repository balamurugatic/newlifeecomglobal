import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Wallet, ArrowRightLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";

const UserAffiliateWallet = () => {
  const { user } = useAuth();
  const [wallet, setWallet] = useState<any>(null);
  const [txns, setTxns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [transferAmt, setTransferAmt] = useState("");
  const [transferring, setTransferring] = useState(false);
  const [open, setOpen] = useState(false);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    await supabase.rpc("ensure_affiliate_wallet", { p_user_id: user.id });
    const [{ data: w }, { data: t }] = await Promise.all([
      supabase.from("affiliate_wallets").select("*").eq("user_id", user.id).maybeSingle(),
      supabase.from("affiliate_wallet_transactions").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(200),
    ]);
    setWallet(w || { balance: 0, total_earned: 0, total_transferred: 0 });
    setTxns(t || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [user]);

  const handleTransfer = async () => {
    const amt = Number(transferAmt);
    if (!amt || amt <= 0) { toast.error("Enter a valid amount"); return; }
    if (amt > Number(wallet?.balance || 0)) { toast.error("Insufficient balance"); return; }
    setTransferring(true);
    const { error } = await supabase.rpc("transfer_affiliate_to_main", { p_amount: amt });
    setTransferring(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`₹${amt} transferred to main wallet`);
    setOpen(false);
    setTransferAmt("");
    load();
  };

  return (
    <UserDashboardLayout>
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        <h1 className="font-display text-2xl font-bold flex items-center gap-2">
          <Wallet className="w-6 h-6 text-primary" /> Product Affiliate Wallet
        </h1>
        <p className="text-sm text-muted-foreground">
          Earn commission whenever someone buys a product through your shared affiliate link.
        </p>

        <div className="grid sm:grid-cols-3 gap-4">
          <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/30">
            <CardContent className="p-5">
              <p className="text-xs text-muted-foreground">Available Balance</p>
              <p className="text-3xl font-bold text-primary">₹{Number(wallet?.balance || 0).toFixed(2)}</p>
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" className="mt-3 btn-gold rounded-full" disabled={!wallet?.balance}>
                    <ArrowRightLeft className="w-3 h-3 mr-1" /> Transfer to Main Wallet
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Transfer to Main Wallet</DialogTitle></DialogHeader>
                  <div className="space-y-3">
                    <p className="text-sm text-muted-foreground">Available: <span className="font-bold text-primary">₹{Number(wallet?.balance || 0).toFixed(2)}</span></p>
                    <div>
                      <Label>Amount (₹)</Label>
                      <Input type="number" value={transferAmt} onChange={(e) => setTransferAmt(e.target.value)} placeholder="0" />
                    </div>
                    <Button onClick={handleTransfer} disabled={transferring} className="w-full btn-gold rounded-full">
                      {transferring ? <Loader2 className="w-4 h-4 animate-spin" /> : "Transfer"}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </CardContent>
          </Card>
          <Card><CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Total Earned</p>
            <p className="text-2xl font-bold">₹{Number(wallet?.total_earned || 0).toFixed(2)}</p>
          </CardContent></Card>
          <Card><CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Total Transferred</p>
            <p className="text-2xl font-bold">₹{Number(wallet?.total_transferred || 0).toFixed(2)}</p>
          </CardContent></Card>
        </div>

        <Card>
          <CardContent className="p-4">
            {loading ? (
              <p className="text-center py-8 text-muted-foreground">Loading...</p>
            ) : txns.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground text-sm">
                No transactions yet. Share product links from the Shop to start earning!
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Type</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {txns.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell className="text-xs whitespace-nowrap">
                          {new Date(t.created_at).toLocaleDateString()}
                          <div className="text-[10px] text-muted-foreground">
                            {new Date(t.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs">{t.description || "—"}</TableCell>
                        <TableCell className={`text-right font-bold ${t.direction === "credit" ? "text-primary" : "text-muted-foreground"}`}>
                          {t.direction === "credit" ? "+" : "−"}₹{Number(t.amount).toFixed(2)}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={t.direction === "credit" ? "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/30" : "bg-muted text-muted-foreground"}>
                            {t.direction === "credit" ? "Credit" : "Debit"}
                          </Badge>
                        </TableCell>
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

export default UserAffiliateWallet;
