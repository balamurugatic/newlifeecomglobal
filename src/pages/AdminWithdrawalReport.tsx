import { useMemo, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import PageHeader from "@/components/admin/ui/PageHeader";
import StatCard from "@/components/admin/ui/StatCard";
import ReportToolbar from "@/components/admin/ReportToolbar";
import { Input } from "@/components/ui/input";
import { useReportPeriod } from "@/hooks/useReportPeriod";
import { inr } from "@/lib/reportPeriod";
import { IndianRupee, Clock, CheckCircle, XCircle, Search, Wallet } from "lucide-react";

const AdminWithdrawalReport = () => {
  const r = useReportPeriod("admin_withdrawal_report");
  const [q, setQ] = useState("");
  const s = r.summary || {};

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return r.rows || [];
    return (r.rows || []).filter((row: any) =>
      `${row.user_id} ${row.user_name}`.toLowerCase().includes(t));
  }, [r.rows, q]);

  const exportRows = rows.map((row: any) => ({
    "User ID": row.user_id,
    "User Name": row.user_name,
    Requests: row.requests,
    Requested: row.requested,
    Approved: row.approved,
    Paid: row.paid,
    "Pending / Processing": row.pending,
    Failed: row.failed,
    "Rejected / Cancelled": row.rejected,
    "Wallet Balance": row.wallet_balance,
  }));

  return (
    <AdminLayout>
      <PageHeader
        title="Withdrawal Report"
        subtitle="Requested vs approved vs paid, user-wise, for the selected period."
      />
      <ReportToolbar
        period={r.period} onPeriodChange={r.setPeriod}
        from={r.from} to={r.to} onFromChange={r.setFrom} onToChange={r.setTo}
        range={r.range} exportRows={exportRows} exportName="Withdrawal_Report"
        onRefresh={r.reload} loading={r.loading}
      />
      {r.error && <p className="text-sm text-red-600 mb-4">{r.error}</p>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <StatCard label="Total Requests" value={s.requests ?? 0} icon={Clock} />
        <StatCard label="Requested Amount" value={inr(s.requested_amount)} icon={IndianRupee} />
        <StatCard label="Pending" value={inr(s.pending_amount)} icon={Clock} />
        <StatCard label="Processing" value={inr(s.processing_amount)} icon={Clock} />
        <StatCard label="Approved" value={inr(s.approved_amount)} icon={CheckCircle} />
        <StatCard label="Paid" value={inr(s.paid_amount)} icon={CheckCircle} tone="positive" />
        <StatCard label="Failed" value={inr(s.failed_amount)} icon={XCircle} tone="negative" />
        <StatCard label="Rejected / Cancelled" value={inr(s.rejected_amount)} icon={XCircle} />
        <StatCard label="Remaining Payable (all wallets)" value={inr(s.remaining_payable)} icon={Wallet} />
      </div>

      <div className="bg-white border border-[#E5E7EB] rounded-lg">
        <div className="p-4 border-b border-[#F3F4F6] print:hidden">
          <div className="relative max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
            <Input className="pl-9" placeholder="Search User ID or name…" value={q}
              onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#F9FAFB] text-[#6B7280]">
              <tr>
                {["User ID", "User Name", "Requests", "Requested", "Approved", "Paid",
                  "Pending", "Failed", "Rejected", "Wallet Balance"].map((h) => (
                  <th key={h} className="text-left px-3 py-2 font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {r.loading ? (
                <tr><td colSpan={10} className="text-center py-10 text-[#6B7280]">Loading…</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={10} className="text-center py-10 text-[#6B7280]">No withdrawal requests in this period</td></tr>
              ) : rows.map((row: any, i: number) => (
                <tr key={i} className="border-t border-[#F3F4F6]">
                  <td className="px-3 py-2 font-medium">{row.user_id}</td>
                  <td className="px-3 py-2">{row.user_name}</td>
                  <td className="px-3 py-2">{row.requests}</td>
                  <td className="px-3 py-2">{inr(row.requested)}</td>
                  <td className="px-3 py-2">{inr(row.approved)}</td>
                  <td className="px-3 py-2 text-[#15803D]">{inr(row.paid)}</td>
                  <td className="px-3 py-2">{inr(row.pending)}</td>
                  <td className="px-3 py-2 text-red-600">{inr(row.failed)}</td>
                  <td className="px-3 py-2">{inr(row.rejected)}</td>
                  <td className="px-3 py-2">{inr(row.wallet_balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  );
};

export default AdminWithdrawalReport;
