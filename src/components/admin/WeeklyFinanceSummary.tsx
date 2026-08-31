import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { inr, resolvePeriod } from "@/lib/reportPeriod";
import { ArrowUpRight, ShoppingBag, Percent, Banknote, Wallet } from "lucide-react";

/** This-week finance snapshot, computed by the same DB report RPCs the reports use. */
const WeeklyFinanceSummary = () => {
  const [d, setD] = useState<any>(null);

  useEffect(() => {
    (async () => {
      const { start, end } = resolvePeriod("this_week");
      const args = { p_start: start.toISOString(), p_end: end.toISOString() };
      const [b, c, p, w] = await Promise.all([
        (supabase as any).rpc("admin_business_report", args),
        (supabase as any).rpc("admin_commission_report", args),
        (supabase as any).rpc("admin_payments_report", args),
        (supabase as any).rpc("admin_withdrawal_report", args),
      ]);
      setD({
        business: b.data?.summary ?? {},
        commission: c.data?.summary ?? {},
        payments: p.data?.summary ?? {},
        withdrawals: w.data?.summary ?? {},
      });
    })();
  }, []);

  const cards = [
    {
      label: "Weekly Sales", value: inr(d?.business?.paid_sales_amount),
      sub: `${d?.business?.paid_orders ?? 0} paid orders`,
      href: "/admin/reports/business", icon: ShoppingBag,
      grad: "from-emerald-500 to-green-600",
    },
    {
      label: "Weekly Commission", value: inr(d?.commission?.total_commission),
      sub: `${d?.commission?.total_pairs ?? 0} pairs matched`,
      href: "/admin/reports/commission", icon: Percent,
      grad: "from-amber-500 to-yellow-600",
    },
    {
      label: "Paid This Week", value: inr(d?.payments?.total_paid),
      sub: `${d?.payments?.users_paid ?? 0} users paid`,
      href: "/admin/reports/payments", icon: Banknote,
      grad: "from-sky-500 to-blue-600",
    },
    {
      label: "Pending Withdrawals", value: inr(d?.withdrawals?.pending_amount),
      sub: `Payable ${inr(d?.withdrawals?.remaining_payable)}`,
      href: "/admin/withdrawals", icon: Wallet,
      grad: "from-fuchsia-500 to-purple-600",
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <p className="text-sm font-semibold text-foreground">This Week — Finance Summary</p>
        <Link to="/admin/reports/business" className="text-xs text-primary flex items-center gap-1">
          Open reports <ArrowUpRight className="w-3 h-3" />
        </Link>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        {cards.map((c) => (
          <Link key={c.label} to={c.href}
            className="group relative overflow-hidden rounded-2xl border border-border/50 bg-card/60 backdrop-blur-xl p-4 hover:shadow-lg hover:-translate-y-0.5 transition-all">
            <div className={`absolute -top-10 -right-10 w-32 h-32 rounded-full bg-gradient-to-br ${c.grad} opacity-20 blur-2xl`} />
            <div className={`relative w-10 h-10 rounded-xl bg-gradient-to-br ${c.grad} flex items-center justify-center shadow-md`}>
              <c.icon className="w-5 h-5 text-white" />
            </div>
            <p className="relative text-xs text-muted-foreground mt-3">{c.label}</p>
            <p className="relative text-xl md:text-2xl font-bold text-foreground tracking-tight">
              {d ? c.value : "…"}
            </p>
            <p className="relative text-[11px] text-muted-foreground mt-0.5">{d ? c.sub : ""}</p>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default WeeklyFinanceSummary;
