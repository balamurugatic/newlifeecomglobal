import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Wallet, Calendar, Download, IndianRupee, Clock, Eye, ExternalLink } from "lucide-react";

type Payout = {
  id: string; amount: number; status: string; week_tag: string;
  transaction_id: string | null; created_at: string; paid_at: string | null;
  failure_reason: string | null; receipt_path: string | null; is_auto: boolean;
};

const statusVariant: Record<string, any> = {
  pending: "secondary", manual_review: "secondary", processing: "default",
  paid: "default", failed: "destructive", rejected: "destructive",
};

const nextSunday = () => {
  const d = new Date();
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7));
  d.setHours(10, 0, 0, 0);
  return d;
};

const UserPayouts = () => {
  const { user } = useAuth();
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [balance, setBalance] = useState(0);
  const [minAmount, setMinAmount] = useState(1000);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [{ data: p }, { data: w }, { data: s }] = await Promise.all([
        supabase.from("payout_requests").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
        supabase.from("wallets").select("balance").eq("user_id", user.id).maybeSingle(),
        supabase.from("payout_settings").select("min_payout_amount").limit(1).maybeSingle(),
      ]);
      setPayouts(p || []);
      setBalance(Number(w?.balance ?? 0));
      setMinAmount(Number(s?.min_payout_amount ?? 1000));
      setLoading(false);
    })();
  }, [user]);

  const eligible = balance >= minAmount;
  const next = nextSunday();

  const downloadReceipt = async (path: string) => {
    const { data } = await supabase.storage.from("payout-receipts").createSignedUrl(path, 60);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
  };

  return (
    <UserDashboardLayout>
      <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
          <Wallet className="w-6 h-6" /> My Payouts
        </h1>

        <div className="grid sm:grid-cols-3 gap-4">
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="p-5">
              <IndianRupee className="w-5 h-5 text-primary mb-1" />
              <p className="text-2xl font-bold text-primary">₹{balance.toLocaleString("en-IN")}</p>
              <p className="text-xs text-muted-foreground">Eligible Payout Amount</p>
              {!eligible && <p className="text-[10px] text-yellow-600 mt-1">Min ₹{minAmount} required</p>}
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <Calendar className="w-5 h-5 text-primary mb-1" />
              <p className="text-lg font-bold text-foreground">{next.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" })}</p>
              <p className="text-xs text-muted-foreground">Next Auto Payout (10:00 AM IST)</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <Clock className="w-5 h-5 text-primary mb-1" />
              <p className="text-2xl font-bold text-foreground">{payouts.length}</p>
              <p className="text-xs text-muted-foreground">Total Payouts</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardContent className="p-4">
            <h2 className="font-display font-bold mb-3">Payout History</h2>
            {loading ? <p className="text-center py-6 text-muted-foreground">Loading...</p>
              : payouts.length === 0 ? <p className="text-center py-6 text-muted-foreground">No payouts yet</p>
              : <div className="space-y-2">
                {payouts.map(p => (
                  <div key={p.id} className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50 border border-border">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-lg">₹{Number(p.amount).toLocaleString("en-IN")}</p>
                        <Badge variant={statusVariant[p.status]}>{p.status.replace("_", " ")}</Badge>
                        {p.is_auto && <Badge variant="outline" className="text-[9px]">AUTO</Badge>}
                      </div>
                      <p className="text-[10px] text-muted-foreground mt-1">
                        Week {p.week_tag} • {new Date(p.created_at).toLocaleDateString("en-IN")}
                        {p.transaction_id && ` • TXN: ${p.transaction_id}`}
                      </p>
                      {p.failure_reason && <p className="text-[10px] text-destructive">{p.failure_reason}</p>}
                    </div>
                    {p.receipt_path && (
                      <Button size="sm" variant="outline" onClick={() => downloadReceipt(p.receipt_path!)}>
                        <Download className="w-3 h-3 mr-1" /> Receipt
                      </Button>
                    )}
                  </div>
                ))}
              </div>}
          </CardContent>
        </Card>
      </div>
    </UserDashboardLayout>
  );
};

export default UserPayouts;
