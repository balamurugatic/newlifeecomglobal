import { useMemo, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import PageHeader from "@/components/admin/ui/PageHeader";
import StatCard from "@/components/admin/ui/StatCard";
import ReportToolbar from "@/components/admin/ReportToolbar";
import { Input } from "@/components/ui/input";
import { useReportPeriod } from "@/hooks/useReportPeriod";
import { inr } from "@/lib/reportPeriod";
import { cn } from "@/lib/utils";
import {
  ShoppingBag, IndianRupee, CheckCircle, Clock, XCircle, RotateCcw,
  Users, UserPlus, Search, TrendingUp,
} from "lucide-react";

const FILTERS = ["all", "paid", "pending", "cancelled", "refunded"] as const;
type F = (typeof FILTERS)[number];

const AdminWeeklyBusiness = () => {
  const r = useReportPeriod("admin_business_report");
  const [q, setQ] = useState("");
  const [f, setF] = useState<F>("all");

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (r.rows || []).filter((row: any) => {
      if (f === "cancelled" && row.order_status !== "cancelled") return false;
      if (f === "refunded" && row.payment_status !== "refunded" && row.order_status !== "refunded") return false;
      if ((f === "paid" || f === "pending") && row.payment_status !== f) return false;
      if (!s) return true;
      return [row.order_id, row.user_id, row.user_name, row.product,
        new Date(row.date).toLocaleDateString()]
        .join(" ").toLowerCase().includes(s);
    });
  }, [r.rows, q, f]);

  const exportRows = rows.map((row: any) => ({
    Date: new Date(row.date).toLocaleString(),
    "Order ID": row.order_id,
    "User ID": row.user_id,
    "User Name": row.user_name,
    "Product / Package": row.product,
    "Order Amount": row.amount,
    PV: row.pv,
    "Payment Status": row.payment_status,
    "Order Status": row.order_status,
    "Commission Generated": row.commission,
    "Commission Status": row.commission_status,
  }));

  const s = r.summary || {};

  return (
    <AdminLayout>
      <PageHeader
        title="Weekly Business Report"
        subtitle="Sales and orders straight from the orders ledger — user / ID wise."
      />
      <ReportToolbar
        period={r.period} onPeriodChange={r.setPeriod}
        from={r.from} to={r.to} onFromChange={r.setFrom} onToChange={r.setTo}
        range={r.range} exportRows={exportRows} exportName="Weekly_Business_Report"
        onRefresh={r.reload} loading={r.loading}
      />

      {r.error && <p className="text-sm text-red-600 mb-4">{r.error}</p>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <StatCard label="Total Sales Amount" value={inr(s.total_sales_amount)} icon={IndianRupee} />
        <StatCard label="Paid Sales Amount" value={inr(s.paid_sales_amount)} icon={CheckCircle} />
        <StatCard label="Total Orders" value={s.total_orders ?? 0} icon={ShoppingBag} />
        <StatCard label="Total PV" value={Number(s.total_pv || 0)} icon={TrendingUp} />
        <StatCard label="Paid Orders" value={s.paid_orders ?? 0} icon={CheckCircle} />
        <StatCard label="Pending Orders" value={s.pending_orders ?? 0} icon={Clock} />
        <StatCard label="Cancelled Orders" value={s.cancelled_orders ?? 0} icon={XCircle} />
        <StatCard label="Refunded Orders" value={s.refunded_orders ?? 0} icon={RotateCcw} />
        <StatCard label="New Users (period)" value={s.new_users ?? 0} icon={UserPlus} />
        <StatCard label="Active Members" value={s.active_members ?? 0} icon={Users} />
        <StatCard label="Users Who Generated Sales" value={s.selling_users ?? 0} icon={Users} />
      </div>

      <div className="bg-white border border-[#E5E7EB] rounded-lg">
        <div className="p-4 flex flex-wrap items-center gap-2 border-b border-[#F3F4F6] print:hidden">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
            <Input className="pl-9" placeholder="Search User ID, name, Order ID, date…"
              value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {FILTERS.map((x) => (
            <button key={x} onClick={() => setF(x)}
              className={cn("px-3 py-1.5 text-sm rounded-md border capitalize",
                f === x ? "bg-[#16A34A] text-white border-[#16A34A]"
                  : "bg-white text-[#374151] border-[#E5E7EB]")}>
              {x}
            </button>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#F9FAFB] text-[#6B7280]">
              <tr>
                {["Date", "Order ID", "User ID", "User Name", "Product / Package", "Amount",
                  "Payment", "Order", "Commission", "Comm. Status"].map((h) => (
                  <th key={h} className="text-left px-3 py-2 font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {r.loading ? (
                <tr><td colSpan={10} className="text-center py-10 text-[#6B7280]">Loading…</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={10} className="text-center py-10 text-[#6B7280]">No sales found for this period</td></tr>
              ) : rows.slice(0, 500).map((row: any, i: number) => (
                <tr key={i} className="border-t border-[#F3F4F6]">
                  <td className="px-3 py-2 whitespace-nowrap">{new Date(row.date).toLocaleDateString()}</td>
                  <td className="px-3 py-2 font-medium">{row.order_id}</td>
                  <td className="px-3 py-2">{row.user_id}</td>
                  <td className="px-3 py-2">{row.user_name}</td>
                  <td className="px-3 py-2 max-w-[240px] truncate">{row.product}</td>
                  <td className="px-3 py-2">{inr(row.amount)}</td>
                  <td className="px-3 py-2 capitalize">{row.payment_status}</td>
                  <td className="px-3 py-2 capitalize">{row.order_status}</td>
                  <td className="px-3 py-2">{inr(row.commission)}</td>
                  <td className="px-3 py-2 capitalize">{row.commission_status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length > 500 && (
          <p className="text-xs text-[#6B7280] text-center py-2">
            Showing 500 of {rows.length}. Export to see all.
          </p>
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminWeeklyBusiness;
