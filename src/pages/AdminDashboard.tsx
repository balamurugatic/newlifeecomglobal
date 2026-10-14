import { useAuth } from "@/contexts/AuthContext";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { useAdminOverview } from "@/hooks/useAdminOverview";
import { inr } from "@/lib/reportPeriod";
import { Users, ShoppingBag, Banknote, ShieldCheck, Wallet, ArrowUpRight, RefreshCw, AlertCircle, CheckCircle2, UserPlus, Package, BarChart3, ChevronRight, Clock } from "lucide-react";
import logo from "@/assets/logo.png";

const AdminDashboard = () => {
  const { user, isAdmin } = useAuth();
  const { data, loading, error, refresh, updatedAt } = useAdminOverview(!!user && isAdmin);
  const value = (n: number | undefined, money = false) => loading ? "…" : n === undefined ? "—" : money ? inr(n) : n.toLocaleString("en-IN");
  const metrics = [
    { label: "Total users", value: value(data?.users), detail: "Non-deleted accounts", icon: Users, href: "/admin/users", tone: "blue" },
    { label: "Total orders", value: value(data?.business.total_orders), detail: `${value(data?.business.paid_orders)} paid orders`, icon: ShoppingBag, href: "/admin/orders", tone: "gold" },
    { label: "Paid sales", value: value(data?.business.paid_sales_amount, true), detail: "All-time · paid orders only", icon: Banknote, href: "/admin/reports/business", tone: "blue" },
    { label: "Pending KYC", value: value(data?.kyc), detail: "Awaiting verification", icon: ShieldCheck, href: "/admin/kyc", tone: "gold" },
    { label: "Pending payouts", value: value(data?.payouts.count), detail: value(data?.payouts.amount, true) + " awaiting review", icon: Wallet, href: "/admin/payout-management", tone: "rose" },
  ];
  const actions = [
    { label: "Create member", icon: UserPlus, href: "/admin/create-user" },
    { label: "Manage orders", icon: ShoppingBag, href: "/admin/orders" },
    { label: "Review KYC", icon: ShieldCheck, href: "/admin/kyc" },
    { label: "Manage payouts", icon: Wallet, href: "/admin/payout-management" },
    { label: "Package master", icon: Package, href: "/admin/packages" },
    { label: "Business reports", icon: BarChart3, href: "/admin/reports/business" },
  ];
  const alerts = data ? [
    { count: data.kyc, title: "KYC verification", detail: "Member documents awaiting your review", href: "/admin/kyc", icon: ShieldCheck, tone: "gold" },
    { count: data.payouts.count, title: "Payout approvals", detail: `${inr(data.payouts.amount)} awaiting review`, href: "/admin/payout-management", icon: Wallet, tone: "blue" },
    { count: data.payouts.failed, title: "Failed payouts", detail: "Check payment failures before retrying", href: "/admin/payout-management", icon: AlertCircle, tone: "rose" },
    { count: data.business.pending_orders, title: "Pending order payments", detail: "Orders awaiting payment confirmation", href: "/admin/orders", icon: ShoppingBag, tone: "gold" },
    { count: data.withdrawals.pending_requests, title: "Withdrawal requests", detail: `${inr(data.withdrawals.pending_amount)} awaiting approval`, href: "/admin/withdrawals", icon: Clock, tone: "blue" },
  ].filter(a => a.count > 0) : [];

  return <AdminLayout homeTheme>
    <div className="admin-home mx-auto max-w-[1440px] space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="text-xs font-semibold uppercase text-accent mb-2">NEWLIFE · Executive overview</p>
          <h1 className="font-display text-3xl font-semibold text-foreground">Business overview</h1>
          <p className="mt-2 text-sm text-muted-foreground">{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-muted-foreground flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-primary" />{loading ? "Updating…" : updatedAt ? `Updated ${updatedAt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}` : "Awaiting data"}</span>
          <Button variant="outline" size="sm" onClick={refresh} disabled={loading}><RefreshCw className={loading ? "animate-spin motion-reduce:animate-none" : ""} />Refresh</Button>
          <Button asChild size="sm"><Link to="/admin/reports/business"><BarChart3 />View reports</Link></Button>
        </div>
      </header>
      {error && <div role="alert" className="flex flex-wrap items-center gap-3 border border-destructive/30 bg-destructive/5 rounded-lg p-4 text-sm text-destructive"><AlertCircle className="h-5 w-5 shrink-0" /><span className="flex-1">Business data could not be refreshed. {data ? "The last successful totals are shown." : "Totals are unavailable."}</span><Button variant="outline" size="sm" onClick={refresh}>Try again</Button></div>}
      <section aria-label="Business totals" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {metrics.map(m => <Link key={m.label} to={m.href} className="admin-metric rounded-lg border border-border bg-card p-5 min-w-0 transition-colors hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <div className="flex justify-between items-center mb-5"><span className={`admin-tone-${m.tone} inline-flex h-9 w-9 items-center justify-center rounded-md`}><m.icon className="h-[18px] w-[18px]" /></span><ArrowUpRight className="h-4 w-4 text-muted-foreground" /></div>
          <p className="text-sm text-muted-foreground">{m.label}</p><p className="mt-2 text-2xl font-semibold tabular-nums break-words text-foreground">{m.value}</p><p className="mt-2 text-xs text-muted-foreground">{m.detail}</p>
        </Link>)}
      </section>
      <section aria-label="Weekly business" className="admin-week grid md:grid-cols-[1.2fr_2fr] gap-6 py-6 px-6 rounded-lg">
        <div className="flex items-center gap-4"><img src={logo} alt="NEWLIFE" className="h-12 w-12 object-contain admin-brand-mark rounded-md" /><div><p className="text-xs uppercase admin-week-muted">Monday – Sunday</p><h2 className="font-display text-xl font-medium mt-1">This week's business</h2></div></div>
        <div className="grid grid-cols-3 gap-3 md:gap-6">
          {[{ label: "Paid sales", value: value(data?.week.paid_sales_amount, true) }, { label: "Orders", value: value(data?.week.total_orders) }, { label: "New users", value: value(data?.week.new_users) }].map(s => <div key={s.label} className="min-w-0"><p className="text-xs admin-week-muted">{s.label}</p><p className="mt-2 text-lg md:text-2xl font-semibold tabular-nums break-words">{s.value}</p></div>)}
        </div>
      </section>
      <div className="grid xl:grid-cols-[1.65fr_1fr] gap-8">
        <section className="min-w-0" aria-label="Recent orders">
          <div className="flex items-center justify-between gap-3 mb-4"><div><p className="text-xs uppercase text-accent font-semibold mb-1">Commerce</p><h2 className="font-display text-xl font-semibold">Recent orders</h2></div><Button asChild variant="ghost" size="sm"><Link to="/admin/orders">All orders<ArrowUpRight /></Link></Button></div>
          <div className="overflow-x-auto border-y border-border">
            <table className="w-full text-sm whitespace-nowrap"><thead><tr className="text-left text-xs text-muted-foreground bg-muted/50"><th className="py-3 pr-4 pl-3 font-medium">Order / Customer</th><th className="p-3 font-medium">Date</th><th className="p-3 font-medium">Payment</th><th className="p-3 text-right font-medium">Amount</th></tr></thead><tbody>
              {data?.orders.map((o, i) => <tr key={`${o.order_id}-${i}`} className="border-t border-border"><td className="p-3"><Link to="/admin/orders" className="font-medium text-foreground hover:text-primary">{o.order_id}</Link><p className="text-xs text-muted-foreground mt-1 max-w-52 truncate">{o.user_name}</p></td><td className="p-3 text-muted-foreground text-xs">{new Date(o.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}</td><td className="p-3"><span className={`inline-flex rounded-md px-2 py-1 text-xs capitalize ${o.payment_status === "paid" ? "admin-tone-blue" : "admin-tone-gold"}`}>{o.payment_status}</span></td><td className="p-3 text-right font-medium tabular-nums">{inr(o.amount)}</td></tr>)}
              {!data?.orders.length && <tr><td colSpan={4} className="py-14 text-center text-muted-foreground"><ShoppingBag className="h-7 w-7 mx-auto mb-3 text-accent" />{loading ? "Loading orders…" : data ? "No orders yet" : "Order data unavailable"}</td></tr>}
            </tbody></table>
          </div>
          <div className="grid grid-cols-2 gap-6 py-5 border-b border-border"><div><p className="text-xs text-muted-foreground">Active members</p><p className="text-xl font-semibold mt-1">{value(data?.business.active_members)}</p></div><div><p className="text-xs text-muted-foreground">Paid withdrawals · all time</p><p className="text-xl font-semibold mt-1">{value(data?.payments.total_paid, true)}</p></div></div>
        </section>
        <section aria-label="Priority alerts" id="priority-alerts">
          <div className="flex justify-between items-center mb-4"><div><p className="text-xs uppercase text-accent font-semibold mb-1">Attention required</p><h2 className="font-display text-xl font-semibold">Priority alerts</h2></div><span className="text-xs text-muted-foreground">{data ? `${alerts.length} queues` : "—"}</span></div>
          <div className="border-y border-border divide-y divide-border">
            {alerts.map(a => <Link key={a.title} to={a.href} className="flex items-center gap-3 py-4 hover:bg-muted/40 transition-colors"><span className={`admin-tone-${a.tone} h-10 w-10 shrink-0 rounded-md flex items-center justify-center`}><a.icon className="h-[18px] w-[18px]" /></span><div className="flex-1 min-w-0"><p className="text-sm font-semibold">{a.title}<span className="ml-2 text-accent">{a.count}</span></p><p className="text-xs text-muted-foreground mt-1">{a.detail}</p></div><ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" /></Link>)}
            {!alerts.length && <div className="py-12 text-center"><CheckCircle2 className="h-7 w-7 mx-auto mb-3 text-primary" /><p className="text-sm font-medium">{loading ? "Checking queues…" : data ? "All caught up" : "Alerts unavailable"}</p><p className="text-xs text-muted-foreground mt-2">{data ? "No pending items require review." : ""}</p></div>}
          </div>
        </section>
      </div>
      <section aria-label="Quick actions" className="pt-2">
        <div className="flex justify-between items-center mb-4"><h2 className="font-display text-xl font-semibold">Quick actions</h2><span className="text-xs text-muted-foreground">Daily operations</span></div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">{actions.map(a => <Button asChild key={a.label} variant="outline" className="h-auto py-4 px-3 justify-start bg-card text-foreground whitespace-normal"><Link to={a.href}><a.icon className="text-accent" /><span className="text-xs">{a.label}</span></Link></Button>)}</div>
      </section>
      <footer className="pt-4 border-t border-border text-xs text-muted-foreground flex flex-wrap justify-between gap-2"><span>NEWLIFE GLOBAL E-COMMERCE PVT LTD</span><span>All amounts in INR · live business records</span></footer>
    </div>
  </AdminLayout>;
};
export default AdminDashboard;
