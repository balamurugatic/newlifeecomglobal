import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ShoppingCart, TrendingUp, ArrowDownCircle, ArrowUpCircle } from "lucide-react";

type Txn = {
  id: string;
  direction: "credit" | "debit";
  amount: number;
  source: string;
  description: string | null;
  created_at: string;
};

const sourceLabel: Record<string, string> = {
  mlm_income: "Auto from MLM Income",
  admin_adjustment: "Admin Adjustment",
  order: "Used for Order",
};

const UserRepurchaseWallet = () => {
  const { user } = useAuth();
  const [wallet, setWallet] = useState({ balance: 0, total_credited: 0, total_spent: 0 });
  const [txns, setTxns] = useState<Txn[]>([]);
  const [pct, setPct] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      await supabase.rpc("ensure_repurchase_wallet", { p_user_id: user.id });
      const [{ data: w }, { data: t }, { data: s }] = await Promise.all([
        supabase.from("repurchase_wallets").select("balance,total_credited,total_spent").eq("user_id", user.id).maybeSingle(),
        supabase.from("repurchase_wallet_transactions").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(200),
        supabase.from("repurchase_settings").select("auto_credit_percent,enabled").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
      ]);
      if (w) setWallet({ balance: Number(w.balance), total_credited: Number(w.total_credited), total_spent: Number(w.total_spent) });
      setTxns((t || []) as Txn[]);
      if (s?.enabled) setPct(Number(s.auto_credit_percent));
      setLoading(false);
    })();
  }, [user]);

  return (
    <UserDashboardLayout>
      <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
            <ShoppingCart className="w-6 h-6" /> Repurchase Wallet
          </h1>
          <Link to="/dashboard/shop">
            <Button className="btn-gold rounded-full">Shop Now</Button>
          </Link>
        </div>

        {pct > 0 && (
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="p-4 text-sm text-foreground flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-primary" />
              You earn <strong className="mx-1">{pct}%</strong> of every MLM income credited automatically into this wallet.
              Balance can only be used at shop checkout (cannot be withdrawn).
            </CardContent>
          </Card>
        )}

        <div className="grid sm:grid-cols-3 gap-4">
          <Card className="bg-amber-500/5 border-amber-500/20">
            <CardContent className="p-5 text-center">
              <p className="text-3xl font-bold text-amber-600">₹{wallet.balance.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground mt-1">Available Balance</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 text-center">
              <p className="text-2xl font-bold text-foreground">₹{wallet.total_credited.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground mt-1">Total Credited</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 text-center">
              <p className="text-2xl font-bold text-foreground">₹{wallet.total_spent.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground mt-1">Total Spent</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardContent className="p-4">
            <h2 className="font-display font-bold text-foreground mb-3">Transaction History</h2>
            {loading ? (
              <p className="text-center py-6 text-muted-foreground">Loading...</p>
            ) : txns.length === 0 ? (
              <p className="text-center py-6 text-muted-foreground">No transactions yet.</p>
            ) : (
              <div className="space-y-2">
                {txns.map(t => (
                  <div key={t.id} className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50 gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {t.direction === "credit"
                        ? <ArrowDownCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
                        : <ArrowUpCircle className="w-5 h-5 text-red-600 flex-shrink-0" />}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{t.description || sourceLabel[t.source] || t.source}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {sourceLabel[t.source] || t.source} • {new Date(t.created_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className={`text-sm font-bold ${t.direction === "credit" ? "text-green-600" : "text-red-600"}`}>
                        {t.direction === "credit" ? "+" : "−"}₹{Number(t.amount).toLocaleString()}
                      </p>
                      <Badge variant="secondary" className="text-[9px]">{t.direction}</Badge>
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

export default UserRepurchaseWallet;
