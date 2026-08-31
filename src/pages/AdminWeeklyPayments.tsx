import { useMemo, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import PageHeader from "@/components/admin/ui/PageHeader";
import StatCard from "@/components/admin/ui/StatCard";
import ReportToolbar from "@/components/admin/ReportToolbar";
import { Input } from "@/components/ui/input";
import { useReportPeriod } from "@/hooks/useReportPeriod";
import { inr } from "@/lib/reportPeriod";
import { cn } from "@/lib/utils";
import { IndianRupee, CheckCircle, Clock, XCircle, Search, Wallet } from "lucide-react";

const FILTERS = ["all", "paid", "processing", "failed"] as const;
type F = (typeof FILTERS)[number];

const AdminWeeklyPayments = () => {
  const r = useReportPeriod("admin_payments_report");
  const [q, setQ] = useState("");
  const [f, setF] = useState<F>("all");
  const s = r.summary || {};

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (r.rows || []).filter((row: any) => {
      if (f !== "all" && row.status !== f) return false;
      if (!t) return true;
      return `${row.user_id} ${row.user_name} ${row.reference || ""}`.toLowerCase().includes(t);
    });
  }, [r.rows, q, f]);

  const exportRows = rows.map((row: any) => ({
    "Payment Date": row.paid_at ? new Date(row.paid_at).toLocaleString() : "—",
    "Requested On": new Date(row.created_at).toLocaleString(),
    "User ID": row.user_id,
    "User Name": row.user_name,
    Amount: row.amount,
    Method: row.method,
    Status: row.status,
    Reference: row.reference || "—",
    "Approved By": row.approved_by_name || "—",
    Source: row.source,
  }));

  return (
    <AdminLayout>
      <PageHeader
        title="User Payment Report"
        subtitle="Money actually paid out to users, with references and approvers."
      />
      <ReportToolbar
        period={r.period} onPeriodChange={r.setPeriod}
        from={r.from} to={r.to} onFromChange={r.setFrom} onToChange={r.setTo}
        range={r.range} exportRows={exportRows} exportName="User_Payment_Report"
        onRefresh={r.reload} loading={r.loading}
      />
      {r.error && <p className="text-sm text-red-600 mb-4">{r.error}</p>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <StatCard label="Total Paid" value={inr(s.total_paid)} icon={IndianRupee} />
        <StatCard label="Payments Completed" value={s.paid_count ?? 0} icon={CheckCircle} />
        <StatCard label="In Processing" value={`${s.processing_count ?? 0} · ${inr(s.processing_amount)}`} icon={Clock} />
        <StatCard label="Failed" value={`${s.failed_count ?? 0} · ${inr(s.failed_amount)}`} icon={XCircle} tone="negative" />
        <StatCard label="Users Paid" value={s.paid_users ?? 0} icon={Wallet} />
        <StatCard label="Average Payment" value={inr(s.avg_payment)} icon={IndianRupee} />
        <StatCard label="Bank Transfers" value={s.bank_count ?? 0} icon={IndianRupee} />
        <StatCard label="UPI Transfers" value={s.upi_count ?? 0} icon={IndianRupee} />
      </div>

      <div className="bg-white border border-[#E5E7EB] rounded-lg">
        <div className="p-4 flex flex-wrap gap-2 items-center border-b border-[#F3F4F6] print:hidden">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
            <Input className="pl-9" placeholder="Search User ID, name or reference…"
              value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {FILTERS.map((x) => (
            <button key={x} onClick={() => setF(x)}
              className={cn("px-3 py-1.5 text-sm rounded-md border capitalize",
                f === x ? "bg-[#16A34A] text-white border-[#16A34A]"
                  : "bg-white text-[#374151] border-[#E5E7EB]")}>{x}</button>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#F9FAFB] text-[#6B7280]">
              <tr>
                {["Payment Date", "User ID", "User Name", "Amount", "Method", "Status",
                  "Reference", "Approved By", "Source"].map((h) => (
                  <th key={h} className="text-left px-3 py-2 font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {r.loading ? (
                <tr><td colSpan={9} className="text-center py-10 text-[#6B7280]">Loading…</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={9} className="text-center py-10 text-[#6B7280]">No payments in this period</td></tr>
              ) : rows.map((row: any, i: number) => (
                <tr key={i} className="border-t border-[#F3F4F6]">
                  <td className="px-3 py-2 whitespace-nowrap">{row.paid_at ? new Date(row.paid_at).toLocaleDateString() : "—"}</td>
                  <td className="px-3 py-2">{row.user_id}</td>
                  <td className="px-3 py-2">{row.user_name}</td>
                  <td className="px-3 py-2 font-semibold">{inr(row.amount)}</td>
                  <td className="px-3 py-2 capitalize">{row.method}</td>
                  <td className="px-3 py-2 capitalize">{row.status}</td>
                  <td className="px-3 py-2 font-mono text-xs">{row.reference || "—"}</td>
                  <td className="px-3 py-2">{row.approved_by_name || "—"}</td>
                  <td className="px-3 py-2 capitalize">{row.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  );
};

export default AdminWeeklyPayments;
