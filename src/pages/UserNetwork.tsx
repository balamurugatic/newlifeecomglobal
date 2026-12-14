import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Network, Copy, TrendingUp, Users, IndianRupee, Layers,
  IdCard, FileText, ShoppingBag, ArrowRight, RefreshCcw, Wallet,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { TreeMember } from "@/components/mlm/BinaryTreeView";
import { useDirectReferrals } from "@/hooks/useMemberDashboardMetrics";

type Period = "today" | "week" | "month" | "lifetime";

const periodRange = (p: Period): { start: Date; end: Date; label: string } => {
  const now = new Date();
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  let start = new Date(now);
  if (p === "today") {
    start.setHours(0, 0, 0, 0);
    return { start, end, label: "Today" };
  }
  if (p === "week") {
    const day = (now.getDay() + 6) % 7; // Mon=0
    start.setDate(now.getDate() - day);
    start.setHours(0, 0, 0, 0);
    return { start, end, label: "This Week" };
  }
  if (p === "month") {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { start, end, label: "This Month" };
  }
  start = new Date(2000, 0, 1);
  return { start, end, label: "Lifetime" };
};

type LegSummary = {
  team_size: number; new_joinings: number;
  product_orders: number; product_turnover: number; product_pv: number;
  repurchase_orders: number; repurchase_turnover: number; repurchase_pv: number;
  total_turnover: number; total_pv: number;
};
type TeamSummary = { left: LegSummary; right: LegSummary; totals: any };

const UserNetwork = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [myMember, setMyMember] = useState<TreeMember | null>(null);
  const directReferrals = useDirectReferrals(user?.id);
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [lifetimeIncome, setLifetimeIncome] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<Period>("today");
  const [team, setTeam] = useState<TeamSummary | null>(null);
  const [income, setIncome] = useState<{ total: number; by_type: Record<string, number> }>({ total: 0, by_type: {} });
  const [myOrders, setMyOrders] = useState<any[]>([]);
  const [kycStatus, setKycStatus] = useState<string>("not_submitted");
  const [bankStatus, setBankStatus] = useState<string>("not_submitted");
  const [docCount, setDocCount] = useState<number>(0);

  // Initial load
  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      const [{ data: ownRow }, { data: w }, { data: incLife }, { data: ord }, { data: kyc }, { data: bank }, { data: docs }] = await Promise.all([
        supabase.from("mlm_members").select("*").eq("user_id", user.id).maybeSingle(),
        supabase.from("wallets").select("balance, total_earned").eq("user_id", user.id).maybeSingle(),
        supabase.from("mlm_income").select("amount").eq("user_id", user.id),
        supabase.from("orders").select("id, order_number, total, total_pv, payment_status, order_status, is_repurchase, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(10),
        supabase.from("user_kyc").select("status").eq("user_id", user.id).maybeSingle(),
        supabase.from("user_bank_details").select("status").eq("user_id", user.id).maybeSingle(),
        supabase.from("user_documents").select("id", { count: "exact", head: false }).eq("user_id", user.id),
      ]);
      setMyMember((ownRow as any) || null);
      setWalletBalance(Number(w?.balance || 0));
      setLifetimeIncome((incLife || []).reduce((s, r) => s + Number(r.amount || 0), 0));
      setMyOrders(ord || []);
      if (kyc) setKycStatus(kyc.status);
      if (bank) setBankStatus(bank.status);
      setDocCount((docs as any[] | null)?.length || 0);
      setLoading(false);
    })();
  }, [user]);

  // Period-driven summaries
  useEffect(() => {
    if (!user || !myMember) return;
    const { start, end } = periodRange(period);
    (async () => {
      const [{ data: t }, { data: i }] = await Promise.all([
        supabase.rpc("get_team_business_summary" as any, { p_member_id: myMember.id, p_start: start.toISOString(), p_end: end.toISOString() }),
        supabase.rpc("get_user_income_summary" as any, { p_user_id: user.id, p_start: start.toISOString(), p_end: end.toISOString() }),
      ]);
      if (t) setTeam(t as unknown as TeamSummary);
      if (i) setIncome(i as any);
    })();
  }, [user, myMember, period]);

  const leftCount  = myMember ? Number((myMember as any).left_active_count ?? 0) : 0;
  const rightCount = myMember ? Number((myMember as any).right_active_count ?? 0) : 0;

  const referralLink = `${window.location.origin}/login?tab=signup&ref=${myMember?.member_code || ""}`;
  const copyLink = () => {
    navigator.clipboard.writeText(referralLink);
    toast({ title: "Copied!", description: "Referral link copied." });
  };

  const inr = (n: any) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
  const { label: periodLabel } = periodRange(period);

  return (
    <UserDashboardLayout>
      <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
              <Network className="w-6 h-6 text-primary" /> Sponsor Portal
            </h1>
            <p className="text-xs text-muted-foreground">
              Member <span className="font-mono font-semibold">{myMember?.member_code || "—"}</span> · Track your team's business, purchases, and income.
            </p>
          </div>
          <Tabs value={period} onValueChange={(v) => setPeriod(v as Period)}>
            <TabsList>
              <TabsTrigger value="today">Today</TabsTrigger>
              <TabsTrigger value="week">This Week</TabsTrigger>
              <TabsTrigger value="month">This Month</TabsTrigger>
              <TabsTrigger value="lifetime">Lifetime</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* ID Card & Documents quick row */}
        <div className="grid sm:grid-cols-3 gap-3">
          <QuickAction to="/dashboard/id-card" icon={IdCard} title="ID Card" subtitle="Download / share your Member ID card" badge={kycStatus === "approved" ? "Ready" : "Pending KYC"} badgeOk={kycStatus === "approved"} />
          <QuickAction to="/dashboard/documents" icon={FileText} title="My Documents" subtitle={`${docCount} document(s) on file`} badge="Manage" badgeOk />
          <QuickAction to="/dashboard/kyc" icon={Wallet} title="KYC & Bank" subtitle={`KYC: ${kycStatus} · Bank: ${bankStatus}`} badge={kycStatus === "approved" && bankStatus === "approved" ? "Verified" : "Action needed"} badgeOk={kycStatus === "approved" && bankStatus === "approved"} />
        </div>

        {/* Top KPI cards (period-driven) */}
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">{periodLabel} · Snapshot</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <SummaryCard icon={Users} label="New Joinings" value={String(team?.totals?.new_joinings || 0)} accent="text-primary" />
            <SummaryCard icon={TrendingUp} label="Team Turnover" value={inr(team?.totals?.turnover)} accent="text-foreground" />
            <SummaryCard icon={RefreshCcw} label="Repurchase Turnover" value={inr(team?.totals?.repurchase_turnover)} accent="text-foreground" />
            <SummaryCard icon={Layers} label="Team PV" value={String(team?.totals?.pv || 0)} accent="text-foreground" />
            <SummaryCard icon={IndianRupee} label="My Income" value={inr(income.total)} accent="text-primary" />
            <SummaryCard icon={Wallet} label="Wallet" value={inr(walletBalance)} accent="text-primary" />
          </div>
        </div>

        {/* Lifetime pairs strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <SummaryCard icon={Layers} label="Left Members" value={String(leftCount)} accent="text-emerald-600" />
          <SummaryCard icon={Layers} label="Right Members" value={String(rightCount)} accent="text-amber-600" />
          <SummaryCard icon={TrendingUp} label="Matched Pairs" value={String((myMember as any)?.total_matched_pairs || 0)} accent="text-primary" />
          <SummaryCard icon={IndianRupee} label="Total Pair Commission" value={inr((myMember as any)?.total_pair_commission || 0)} accent="text-primary" />
        </div>

        {/* Left vs Right team breakdown */}
        <div className="grid lg:grid-cols-2 gap-4">
          {team && <LegBreakdown title="Left Team" leg={team.left} accent="emerald" inr={inr} periodLabel={periodLabel} />}
          {team && <LegBreakdown title="Right Team" leg={team.right} accent="amber" inr={inr} periodLabel={periodLabel} />}
        </div>

        {/* Income by type */}
        {Object.keys(income.by_type || {}).length > 0 && (
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><IndianRupee className="w-4 h-4 text-primary" /> {periodLabel} Income Breakdown</CardTitle></CardHeader>
            <CardContent className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {Object.entries(income.by_type).map(([type, amt]) => (
                <div key={type} className="rounded-lg border border-border bg-muted/20 p-3">
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{type.replace(/_/g, " ")}</p>
                  <p className="text-lg font-bold mt-1">{inr(amt)}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* My Purchases */}
        <Card>
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2"><ShoppingBag className="w-4 h-4 text-primary" /> My Recent Purchases</CardTitle>
            <Link to="/dashboard/orders"><Button size="sm" variant="ghost">View all <ArrowRight className="w-3 h-3 ml-1" /></Button></Link>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-muted/40">
                <tr>
                  {["Order #", "Date", "Type", "Amount", "PV", "Payment", "Status"].map(h => <th key={h} className="text-left p-2">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {myOrders.length ? myOrders.map((o) => (
                  <tr key={o.id} className="border-t border-border">
                    <td className="p-2 font-mono">{o.order_number}</td>
                    <td className="p-2">{new Date(o.created_at).toLocaleDateString()}</td>
                    <td className="p-2"><Badge variant={o.is_repurchase ? "default" : "secondary"} className="text-[10px]">{o.is_repurchase ? "Repurchase" : "Product"}</Badge></td>
                    <td className="p-2">{inr(o.total)}</td>
                    <td className="p-2">{o.total_pv || 0}</td>
                    <td className="p-2"><Badge variant={o.payment_status === "paid" ? "default" : "outline"} className="text-[10px]">{o.payment_status}</Badge></td>
                    <td className="p-2"><Badge variant="outline" className="text-[10px]">{o.order_status}</Badge></td>
                  </tr>
                )) : (
                  <tr><td colSpan={7} className="text-center py-6 text-muted-foreground">No purchases yet. <Link to="/dashboard/shop" className="text-primary underline">Shop now →</Link></td></tr>
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>

        {/* Referral link */}
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-2">Share your referral link to grow your team</p>
            <div className="flex gap-2">
              <Input value={referralLink} readOnly className="text-xs bg-muted/30 font-mono" />
              <Button onClick={copyLink} variant="outline" size="icon"><Copy className="w-4 h-4" /></Button>
            </div>
          </CardContent>
        </Card>

        {/* Direct Referral Genealogy */}
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Network className="w-4 h-4 text-primary" /> Genealogy – Direct Referrals</CardTitle></CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            {loading ? (
              <p className="text-center py-12 text-muted-foreground">Loading your direct referrals...</p>
            ) : !myMember ? (
              <p className="text-center py-12 text-muted-foreground">You're not part of the network yet.</p>
            ) : directReferrals.length === 0 ? (
              <p className="text-center py-12 text-muted-foreground">No direct referrals yet.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    {["Member ID", "Name", "Joining Date", "Package", "Account Status"].map((head) => (
                      <th key={head} className="whitespace-nowrap px-3 py-2 text-left font-medium">{head}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {directReferrals.map((row) => (
                    <tr key={row.member_code} className="border-t hover:bg-muted/30">
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">{row.member_code}</td>
                      <td className="whitespace-nowrap px-3 py-2">{row.full_name || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-2">{new Date(row.joining_date).toLocaleDateString("en-IN")}</td>
                      <td className="whitespace-nowrap px-3 py-2">{row.package || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <Badge variant={row.account_status === "active" ? "default" : "secondary"}>{row.account_status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      </div>
    </UserDashboardLayout>
  );
};

const SummaryCard = ({ icon: Icon, label, value, accent }: { icon: any; label: string; value: string; accent: string }) => (
  <Card>
    <CardContent className="p-3">
      <div className="flex items-center gap-2 mb-1">
        <Icon className="w-3.5 h-3.5 text-muted-foreground" />
        <p className="text-[10px] text-muted-foreground uppercase">{label}</p>
      </div>
      <p className={`text-lg font-bold ${accent}`}>{value}</p>
    </CardContent>
  </Card>
);

const QuickAction = ({ to, icon: Icon, title, subtitle, badge, badgeOk }: { to: string; icon: any; title: string; subtitle: string; badge: string; badgeOk?: boolean }) => (
  <Link to={to}>
    <Card className="hover:shadow-md transition-all hover:-translate-y-0.5 cursor-pointer h-full">
      <CardContent className="p-4 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
          <Icon className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm text-foreground">{title}</p>
          <p className="text-xs text-muted-foreground truncate">{subtitle}</p>
        </div>
        <Badge variant={badgeOk ? "default" : "secondary"} className="text-[10px] flex-shrink-0">{badge}</Badge>
      </CardContent>
    </Card>
  </Link>
);

const LegBreakdown = ({ title, leg, accent, inr, periodLabel }: { title: string; leg: LegSummary; accent: "emerald" | "amber"; inr: (n: any) => string; periodLabel: string }) => {
  const colorClass = accent === "emerald" ? "text-emerald-600" : "text-amber-600";
  const bgClass = accent === "emerald" ? "bg-emerald-500/10" : "bg-amber-500/10";
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2"><Users className={`w-4 h-4 ${colorClass}`} /> {title}</CardTitle>
          <Badge variant="secondary" className="text-[10px]">Team Size: {leg.team_size}</Badge>
        </div>
        <p className="text-[11px] text-muted-foreground">{periodLabel} activity</p>
      </CardHeader>
      <CardContent className="space-y-2">
        <Row label="New Joinings" value={String(leg.new_joinings)} />
        <Row label="Product Orders" value={`${leg.product_orders} · ${inr(leg.product_turnover)}`} />
        <Row label="Repurchase Orders" value={`${leg.repurchase_orders} · ${inr(leg.repurchase_turnover)}`} />
        <Row label="Product PV" value={String(leg.product_pv)} />
        <Row label="Repurchase PV" value={String(leg.repurchase_pv)} />
        <div className={`mt-3 rounded-lg ${bgClass} p-3 flex items-center justify-between`}>
          <span className="text-xs font-semibold">Total Turnover</span>
          <span className={`font-bold ${colorClass}`}>{inr(leg.total_turnover)}</span>
        </div>
      </CardContent>
    </Card>
  );
};

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex items-center justify-between text-xs border-b border-border/50 pb-1.5">
    <span className="text-muted-foreground">{label}</span>
    <span className="font-semibold">{value}</span>
  </div>
);

export default UserNetwork;
