import { useMemo, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import PageHeader from "@/components/admin/ui/PageHeader";
import StatCard from "@/components/admin/ui/StatCard";
import ReportToolbar from "@/components/admin/ReportToolbar";
import { Input } from "@/components/ui/input";
import { useReportPeriod } from "@/hooks/useReportPeriod";
import { inr } from "@/lib/reportPeriod";
import { IndianRupee, Users, Layers, Percent, Search, Activity } from "lucide-react";

const AdminWeeklyCommission = () => {
  const r = useReportPeriod("admin_commission_report");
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
    "Total Sales": row.sales,
    "Pair Count": row.pair_count,
    "Matching PV": row.matching_pv,
    "Pair Matching Commission": row.pair_commission,
    "Direct Commission": row.direct_commission,
    "Other / Repurchase Commission": row.repurchase_commission,
    "Gross Commission": row.gross_commission,
    Deduction: row.deduction,
    "Net Commission": row.net_commission,
    "Paid Amount": row.paid_amount,
    "Pending Amount": row.pending_amount,
    "Remaining Payable (Wallet)": row.wallet_balance,
  }));

  return (
    <AdminLayout>
      <PageHeader
        title="Weekly Commission Report"
        subtitle="Commission ledger totals and user-wise breakdown for the selected period."
      />
      <ReportToolbar
        period={r.period} onPeriodChange={r.setPeriod}
        from={r.from} to={r.to} onFromChange={r.setFrom} onToChange={r.setTo}
        range={r.range} exportRows={exportRows} exportName="Weekly_Commission_Report"
        onRefresh={r.reload} loading={r.loading}
      />
      {r.error && <p className="text-sm text-red-600 mb-4">{r.error}</p>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <StatCard label="Total Commission Created" value={inr(s.total_commission)} icon={IndianRupee} />
        <StatCard label="Pair Matching Commission" value={inr(s.pair_matching)} icon={Layers} />
        <StatCard label="Direct Referral Commission" value={inr(s.direct_referral)} icon={IndianRupee} />
        <StatCard label="Repurchase / Other" value={inr(s.repurchase)} icon={IndianRupee} />
        <StatCard label="Gross Commission" value={inr(s.gross_commission)} icon={IndianRupee} />
        <StatCard
          label="Total Deductions"
          value={inr(Number(s.admin_charge || 0) + Number(s.tds || 0) + Number(s.repurchase_deduction || 0))}
          delta={`Admin ${inr(s.admin_charge)} · TDS ${inr(s.tds)} · Repurchase ${inr(s.repurchase_deduction)}`}
          icon={Percent}
        />
        <StatCard label="Net Commission" value={inr(s.net_commission)} icon={IndianRupee} />
        <StatCard label="Total Matched Pairs" value={Number(s.total_pairs || 0)} icon={Layers} />
        <StatCard label="Users Who Earned" value={s.earning_users ?? 0} icon={Users} />
        <StatCard label="Commission Transactions" value={s.transactions ?? 0} icon={Activity} />
        <StatCard label="Credited Transactions" value={s.credited_count ?? 0} icon={Activity} />
        <StatCard label="Pending / Cancelled" value={`${s.pending_count ?? 0} / ${s.cancelled_count ?? 0}`} icon={Activity} />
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
                {["User ID", "User Name", "Sales", "Pairs", "Pair Comm.", "Direct", "Other",
                  "Gross", "Deduction", "Net", "Paid", "Pending", "Remaining Payable"].map((h) => (
                  <th key={h} className="text-left px-3 py-2 font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {r.loading ? (
                <tr><td colSpan={13} className="text-center py-10 text-[#6B7280]">Loading…</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={13} className="text-center py-10 text-[#6B7280]">No commission activity in this period</td></tr>
              ) : rows.map((row: any, i: number) => (
                <tr key={i} className="border-t border-[#F3F4F6]">
                  <td className="px-3 py-2 font-medium">{row.user_id}</td>
                  <td className="px-3 py-2">{row.user_name}</td>
                  <td className="px-3 py-2">{inr(row.sales)}</td>
                  <td className="px-3 py-2">{row.pair_count}</td>
                  <td className="px-3 py-2">{inr(row.pair_commission)}</td>
                  <td className="px-3 py-2">{inr(row.direct_commission)}</td>
                  <td className="px-3 py-2">{inr(row.repurchase_commission)}</td>
                  <td className="px-3 py-2">{inr(row.gross_commission)}</td>
                  <td className="px-3 py-2 text-red-600">{inr(row.deduction)}</td>
                  <td className="px-3 py-2 font-semibold text-[#15803D]">{inr(row.net_commission)}</td>
                  <td className="px-3 py-2">{inr(row.paid_amount)}</td>
                  <td className="px-3 py-2">{inr(row.pending_amount)}</td>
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

export default AdminWeeklyCommission;
