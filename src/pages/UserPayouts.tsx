import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import PayoutStatusBadge from "@/components/payout/PayoutStatusBadge";
import PayoutTimeline from "@/components/payout/PayoutTimeline";
import { Wallet, Calendar, Download, IndianRupee, Clock, Eye, ExternalLink, MessageCircle } from "lucide-react";

type Payout = {
  id: string; amount: number; status: string; week_tag: string;
  transaction_id: string | null; created_at: string; paid_at: string | null;
  reviewed_at: string | null; processed_at: string | null;
  failure_reason: string | null; receipt_path: string | null; is_auto: boolean;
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
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewPayout, setPreviewPayout] = useState<Payout | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [filter, setFilter] = useState<string>("all");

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

  const openPreview = async (p: Payout) => {
    if (!p.receipt_path) return;
    setPreviewPayout(p);
    setPreviewUrl(null);
    setPreviewLoading(true);
    const { data } = await supabase.storage.from("payout-receipts").createSignedUrl(p.receipt_path, 300);
    setPreviewUrl(data?.signedUrl ?? null);
    setPreviewLoading(false);
  };

  const closePreview = () => {
    setPreviewUrl(null);
    setPreviewPayout(null);
  };

  const downloadReceipt = async (path: string) => {
    const { data } = await supabase.storage.from("payout-receipts").createSignedUrl(path, 60);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
  };

  const shareWhatsApp = async (p: Payout) => {
    let receiptLink = "";
    if (p.receipt_path) {
      const { data } = await supabase.storage.from("payout-receipts").createSignedUrl(p.receipt_path, 60 * 60 * 24 * 7);
      receiptLink = data?.signedUrl ?? "";
    }
    const msg =
      `Hi,\n\n` +
      `₹${Number(p.amount).toLocaleString("en-IN")} credited successfully to my account.\n` +
      `Txn ID: ${p.transaction_id ?? "—"}\n` +
      `Date: ${new Date(p.paid_at ?? p.created_at).toLocaleDateString("en-IN")}\n` +
      (receiptLink ? `Receipt: ${receiptLink}\n\n` : `\n`) +
      `- NewLife Team`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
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
            <div className="flex items-center justify-between flex-wrap gap-3 mb-3">
              <h2 className="font-display font-bold">Payout History</h2>
              <Tabs value={filter} onValueChange={setFilter}>
                <TabsList className="h-auto flex-wrap">
                  <TabsTrigger value="all" className="text-xs">All ({payouts.length})</TabsTrigger>
                  <TabsTrigger value="eligible" className="text-xs">Eligible ({payouts.filter(p => p.status === "pending").length})</TabsTrigger>
                  <TabsTrigger value="manual_review" className="text-xs">Pending Approval ({payouts.filter(p => p.status === "manual_review").length})</TabsTrigger>
                  <TabsTrigger value="paid" className="text-xs">Paid ({payouts.filter(p => p.status === "paid").length})</TabsTrigger>
                  <TabsTrigger value="failed" className="text-xs">Failed ({payouts.filter(p => p.status === "failed").length})</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
            {(() => {
              const visible = payouts.filter(p =>
                filter === "all" ? true :
                filter === "eligible" ? p.status === "pending" :
                p.status === filter
              );
              return loading ? <p className="text-center py-6 text-muted-foreground">Loading...</p>
              : visible.length === 0 ? <p className="text-center py-6 text-muted-foreground">No payouts in this category</p>
              : <div className="space-y-2">
                {visible.map(p => (
                  <div key={p.id} className="p-3 rounded-lg hover:bg-muted/50 border border-border space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-bold text-lg">₹{Number(p.amount).toLocaleString("en-IN")}</p>
                          <PayoutStatusBadge status={p.status} />
                          {p.is_auto && <Badge variant="outline" className="text-[9px]">AUTO</Badge>}
                        </div>
                        <p className="text-[10px] text-muted-foreground mt-1">
                          Week {p.week_tag} • {new Date(p.created_at).toLocaleDateString("en-IN")}
                          {p.transaction_id && ` • TXN: ${p.transaction_id}`}
                        </p>
                        {p.failure_reason && <p className="text-[10px] text-destructive">{p.failure_reason}</p>}
                      </div>
                      <div className="flex gap-2 flex-wrap">
                        {p.receipt_path && (
                          <>
                            <Button size="sm" variant="outline" onClick={() => openPreview(p)}>
                              <Eye className="w-3 h-3 mr-1" /> Preview
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => downloadReceipt(p.receipt_path!)}>
                              <Download className="w-3 h-3 mr-1" /> Download
                            </Button>
                          </>
                        )}
                        {p.status === "paid" && (
                          <Button size="sm" variant="outline" className="text-green-700 border-green-500/40 hover:bg-green-500/10" onClick={() => shareWhatsApp(p)}>
                            <MessageCircle className="w-3 h-3 mr-1" /> Share
                          </Button>
                        )}
                      </div>
                    </div>
                    <div className="pt-2 border-t border-border">
                      <PayoutTimeline payout={p} />
                    </div>
                  </div>
                ))}
              </div>;
            })()}
          </CardContent>
        </Card>
      </div>

      <Dialog open={!!previewPayout} onOpenChange={(o) => !o && closePreview()}>
        <DialogContent className="max-w-4xl h-[85vh] flex flex-col p-0 gap-0">
          <DialogHeader className="px-6 py-4 border-b border-border">
            <DialogTitle className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-2">
                <Eye className="w-4 h-4" /> Payout Receipt
                {previewPayout && (
                  <span className="text-sm font-normal text-muted-foreground">
                    ₹{Number(previewPayout.amount).toLocaleString("en-IN")} • Week {previewPayout.week_tag}
                  </span>
                )}
              </span>
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 bg-muted/30 overflow-hidden">
            {previewLoading ? (
              <div className="h-full flex items-center justify-center text-muted-foreground">Loading receipt...</div>
            ) : previewUrl ? (
              <iframe src={previewUrl} className="w-full h-full border-0" title="Payout Receipt" />
            ) : (
              <div className="h-full flex items-center justify-center text-muted-foreground">Receipt unavailable</div>
            )}
          </div>
          <DialogFooter className="px-6 py-3 border-t border-border">
            {previewUrl && (
              <>
                <Button variant="outline" size="sm" onClick={() => window.open(previewUrl, "_blank")}>
                  <ExternalLink className="w-3 h-3 mr-1" /> Open in new tab
                </Button>
                <Button size="sm" onClick={() => previewPayout?.receipt_path && downloadReceipt(previewPayout.receipt_path)}>
                  <Download className="w-3 h-3 mr-1" /> Download
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </UserDashboardLayout>
  );
};

export default UserPayouts;
