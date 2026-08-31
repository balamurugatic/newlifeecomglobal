import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import WeeklyFinanceSummary from "@/components/admin/WeeklyFinanceSummary";
import {
  Users, UserPlus, Wallet, TrendingUp, ShoppingBag, IndianRupee,
  Clock, Activity, Bell, ArrowUpRight, Sparkles, ShieldCheck,
  Network, Package, Crown, ChevronRight, Video,
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  BarChart, Bar, CartesianGrid,
} from "recharts";

type Stats = {
  totalUsers: number;
  activeMembers: number;
  todayJoinings: number;
  totalSales: number;
  walletBalance: number;
  totalPayout: number;
  pendingWithdrawals: number;
  pendingKyc: number;
};

const inr = (n: number) =>
  "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });

const AdminDashboard = () => {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats>({
    totalUsers: 0, activeMembers: 0, todayJoinings: 0, totalSales: 0,
    walletBalance: 0, totalPayout: 0, pendingWithdrawals: 0, pendingKyc: 0,
  });
  const [incomeSeries, setIncomeSeries] = useState<{ day: string; income: number }[]>([]);
  const [salesSeries, setSalesSeries] = useState<{ day: string; sales: number }[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) navigate("/admin/login");
  }, [user, isAdmin, loading, navigate]);

  useEffect(() => {
    if (!user || !isAdmin) return;
    (async () => {
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const todayIso = today.toISOString();
      const since = new Date(); since.setDate(since.getDate() - 13);
      const sinceIso = since.toISOString();

      const [
        usersC, activeC, todayC, salesAgg, walletAgg, payoutDone, payoutPend,
        kycPend, incomeRows, ordersRows, payoutLogsRows, kycRows,
      ] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }).is("deleted_at", null),
        supabase.from("mlm_members").select("id", { count: "exact", head: true }).eq("status", "active"),
        supabase.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", todayIso),
        supabase.from("orders").select("total").eq("payment_status", "paid"),
        supabase.from("wallets").select("balance"),
        supabase.from("payout_requests").select("amount").eq("status", "paid"),
        supabase.from("payout_requests").select("amount", { count: "exact" }).eq("status", "pending"),
        supabase.from("user_kyc").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("mlm_income").select("amount, created_at").gte("created_at", sinceIso),
        supabase.from("orders").select("total, created_at").eq("payment_status", "paid").gte("created_at", sinceIso),
        supabase.from("payout_logs").select("action, created_at, user_id").order("created_at", { ascending: false }).limit(8),
        supabase.from("user_kyc").select("id, status, created_at, user_id").order("created_at", { ascending: false }).limit(5),
      ]);

      setStats({
        totalUsers: usersC.count || 0,
        activeMembers: activeC.count || 0,
        todayJoinings: todayC.count || 0,
        totalSales: (salesAgg.data || []).reduce((a, r: any) => a + Number(r.total || 0), 0),
        walletBalance: (walletAgg.data || []).reduce((a, r: any) => a + Number(r.balance || 0), 0),
        totalPayout: (payoutDone.data || []).reduce((a, r: any) => a + Number(r.amount || 0), 0),
        pendingWithdrawals: (payoutPend.data || []).reduce((a, r: any) => a + Number(r.amount || 0), 0),
        pendingKyc: kycPend.count || 0,
      });

      // Build 14-day series
      const buckets: Record<string, { income: number; sales: number }> = {};
      for (let i = 13; i >= 0; i--) {
        const d = new Date(); d.setDate(d.getDate() - i); d.setHours(0, 0, 0, 0);
        buckets[d.toISOString().slice(0, 10)] = { income: 0, sales: 0 };
      }
      (incomeRows.data || []).forEach((r: any) => {
        const k = new Date(r.created_at).toISOString().slice(0, 10);
        if (buckets[k]) buckets[k].income += Number(r.amount || 0);
      });
      (ordersRows.data || []).forEach((r: any) => {
        const k = new Date(r.created_at).toISOString().slice(0, 10);
        if (buckets[k]) buckets[k].sales += Number(r.total || 0);
      });
      const fmt = (k: string) => new Date(k).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
      setIncomeSeries(Object.entries(buckets).map(([k, v]) => ({ day: fmt(k), income: v.income })));
      setSalesSeries(Object.entries(buckets).map(([k, v]) => ({ day: fmt(k), sales: v.sales })));

      setActivities(payoutLogsRows.data || []);
      setNotifications(kycRows.data || []);
    })();
  }, [user, isAdmin]);

  if (loading) return <div className="min-h-screen flex items-center justify-center"><p>Loading...</p></div>;
  if (!user || !isAdmin) return null;

  const kpis = [
    { label: "Total Users", value: stats.totalUsers, icon: Users, grad: "from-blue-500 to-indigo-600", trend: "+12%" },
    { label: "Active Members", value: stats.activeMembers, icon: ShieldCheck, grad: "from-emerald-500 to-teal-600", trend: "Live" },
    { label: "Today Joinings", value: stats.todayJoinings, icon: UserPlus, grad: "from-purple-500 to-fuchsia-600", trend: "Today" },
    { label: "Total Sales", value: inr(stats.totalSales), icon: ShoppingBag, grad: "from-orange-500 to-rose-600", trend: "+8%" },
    { label: "Wallet Balance", value: inr(stats.walletBalance), icon: Wallet, grad: "from-cyan-500 to-blue-600", trend: "All users" },
    { label: "Total Payout", value: inr(stats.totalPayout), icon: TrendingUp, grad: "from-green-500 to-emerald-600", trend: "Paid" },
    { label: "Pending Withdrawals", value: inr(stats.pendingWithdrawals), icon: Clock, grad: "from-amber-500 to-orange-600", trend: "Review" },
    { label: "Pending KYC", value: stats.pendingKyc, icon: ShieldCheck, grad: "from-pink-500 to-rose-600", trend: "Action" },
  ];

  const quickActions = [
    { label: "Users", icon: Users, href: "/admin/users", grad: "from-blue-500 to-indigo-600" },
    { label: "KYC Queue", icon: ShieldCheck, href: "/admin/kyc", grad: "from-pink-500 to-rose-600" },
    { label: "Payouts", icon: Wallet, href: "/admin/payout-management", grad: "from-emerald-500 to-teal-600" },
    { label: "Orders", icon: ShoppingBag, href: "/admin/orders", grad: "from-orange-500 to-rose-600" },
    { label: "MLM Tree", icon: Network, href: "/admin/mlm/tree", grad: "from-purple-500 to-fuchsia-600" },
    { label: "Packages", icon: Package, href: "/admin/packages", grad: "from-cyan-500 to-blue-600" },
    
    { label: "Reports", icon: Activity, href: "/admin/reports", grad: "from-indigo-500 to-purple-600" },
    { label: "Webinars", icon: Video, href: "/admin/webinars", grad: "from-red-500 to-rose-600" },
  ];

  return (
    <AdminLayout>
      <div className="relative max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-8 space-y-6">
        {/* Decorative gradient blobs */}
        <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-gradient-to-br from-blue-500/20 to-purple-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-gradient-to-br from-fuchsia-500/15 to-cyan-500/15 blur-3xl" />

        {/* Hero header */}
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-700 p-6 md:p-8 text-white shadow-xl">
          <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(circle at 20% 20%, white 1px, transparent 1px)", backgroundSize: "24px 24px" }} />
          <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <Badge className="bg-white/20 hover:bg-white/30 text-white border-0 backdrop-blur mb-3">
                <Sparkles className="w-3 h-3 mr-1" /> NEWLIFE Admin Console
              </Badge>
              <h1 className="font-display text-2xl md:text-4xl font-bold tracking-tight">Welcome back, Admin 👋</h1>
              <p className="text-white/80 text-sm md:text-base mt-1">Your Growth Is Our Mission — here is today's overview.</p>
            </div>
            <div className="flex gap-2">
              <Link to="/admin/users"><Button variant="secondary" className="bg-white text-indigo-700 hover:bg-white/90 rounded-full shadow"><Users className="w-4 h-4 mr-1" />Manage Users</Button></Link>
              <Link to="/admin/payout-management"><Button className="bg-black/30 hover:bg-black/40 backdrop-blur text-white border border-white/20 rounded-full"><Wallet className="w-4 h-4 mr-1" />Payouts</Button></Link>
            </div>
          </div>
        </div>

        {/* KPI grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
          {kpis.map((k) => (
            <div key={k.label} className="group relative overflow-hidden rounded-2xl border border-border/50 bg-card/60 backdrop-blur-xl p-4 hover:shadow-lg hover:-translate-y-0.5 transition-all">
              <div className={`absolute -top-10 -right-10 w-32 h-32 rounded-full bg-gradient-to-br ${k.grad} opacity-20 blur-2xl group-hover:opacity-30 transition`} />
              <div className="relative flex items-start justify-between">
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${k.grad} flex items-center justify-center shadow-md`}>
                  <k.icon className="w-5 h-5 text-white" />
                </div>
                <span className="text-[10px] font-semibold text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-full">{k.trend}</span>
              </div>
              <p className="relative text-xs text-muted-foreground mt-3">{k.label}</p>
              <p className="relative text-xl md:text-2xl font-bold text-foreground tracking-tight">{k.value}</p>
            </div>
          ))}
        </div>

        {/* Weekly finance snapshot (DB-computed) */}
        <WeeklyFinanceSummary />



        {/* Charts */}
        <div className="grid lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2 border-border/50 bg-card/60 backdrop-blur-xl rounded-2xl">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-xs text-muted-foreground">Last 14 days</p>
                  <h3 className="font-display font-bold text-lg flex items-center gap-2">
                    <IndianRupee className="w-4 h-4 text-primary" /> Income Trend
                  </h3>
                </div>
                <Badge variant="secondary" className="bg-blue-500/10 text-blue-600 border-0">
                  <ArrowUpRight className="w-3 h-3 mr-1" /> {inr(incomeSeries.reduce((a, r) => a + r.income, 0))}
                </Badge>
              </div>
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={incomeSeries}>
                  <defs>
                    <linearGradient id="incomeFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(217, 91%, 60%)" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="hsl(271, 81%, 65%)" stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }} />
                  <Area type="monotone" dataKey="income" stroke="hsl(217, 91%, 60%)" strokeWidth={2.5} fill="url(#incomeFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="border-border/50 bg-card/60 backdrop-blur-xl rounded-2xl">
            <CardContent className="p-5">
              <div className="mb-4">
                <p className="text-xs text-muted-foreground">Last 14 days</p>
                <h3 className="font-display font-bold text-lg flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-primary" /> Sales
                </h3>
              </div>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={salesSeries}>
                  <defs>
                    <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(271, 81%, 65%)" />
                      <stop offset="100%" stopColor="hsl(217, 91%, 60%)" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                  <XAxis dataKey="day" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }} />
                  <Bar dataKey="sales" fill="url(#salesFill)" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        {/* Quick actions */}
        <Card className="border-border/50 bg-card/60 backdrop-blur-xl rounded-2xl">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-lg">Quick Actions</h3>
              <Link to="/admin/settings" className="text-xs text-muted-foreground hover:text-foreground">All settings →</Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              {quickActions.map((q) => (
                <Link key={q.label} to={q.href} className="group">
                  <div className="flex flex-col items-center gap-2 p-3 rounded-xl border border-border/40 hover:border-transparent hover:shadow-md transition-all bg-background/40">
                    <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${q.grad} flex items-center justify-center shadow group-hover:scale-110 transition`}>
                      <q.icon className="w-5 h-5 text-white" />
                    </div>
                    <span className="text-xs font-medium text-foreground">{q.label}</span>
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Activity + Notifications */}
        <div className="grid lg:grid-cols-2 gap-4">
          <Card className="border-border/50 bg-card/60 backdrop-blur-xl rounded-2xl">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display font-bold text-lg flex items-center gap-2">
                  <Activity className="w-4 h-4 text-primary" /> Recent Activity
                </h3>
                <Link to="/admin/payout-management"><ChevronRight className="w-4 h-4 text-muted-foreground" /></Link>
              </div>
              <div className="space-y-2">
                {activities.length === 0 && <p className="text-sm text-muted-foreground py-6 text-center">No recent activity</p>}
                {activities.map((a, i) => (
                  <div key={i} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted/40">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
                      <Wallet className="w-4 h-4 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground capitalize">Payout: {a.action?.replaceAll("_", " ")}</p>
                      <p className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleString("en-IN")}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/50 bg-card/60 backdrop-blur-xl rounded-2xl">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display font-bold text-lg flex items-center gap-2">
                  <Bell className="w-4 h-4 text-primary" /> Notifications
                </h3>
                <Link to="/admin/kyc"><ChevronRight className="w-4 h-4 text-muted-foreground" /></Link>
              </div>
              <div className="space-y-2">
                {notifications.length === 0 && <p className="text-sm text-muted-foreground py-6 text-center">All clear ✨</p>}
                {notifications.map((n, i) => (
                  <Link key={i} to="/admin/kyc" className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted/40">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${n.status === "pending" ? "bg-amber-500/15 text-amber-600" : "bg-emerald-500/15 text-emerald-600"}`}>
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">KYC {n.status}</p>
                      <p className="text-xs text-muted-foreground">{new Date(n.created_at).toLocaleString("en-IN")}</p>
                    </div>
                    <Badge variant="secondary" className="capitalize">{n.status}</Badge>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminLayout>
  );
};

export default AdminDashboard;
