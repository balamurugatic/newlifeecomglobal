import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { loadCommissionBanks, maskAccountNumber } from "@/lib/commissionBankDetails";
import { Button } from "@/components/ui/button";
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
  const { user, isAdmin } = useAuth();
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const codes = useMemo(() => (r.rows || []).map((row: any) => row.user_id).sort(), [r.rows]);
  const bankQuery = useQuery({
    queryKey: ["commission-history-banks", user?.id, codes],
    queryFn: () => loadCommissionBanks(codes),
    enabled: isAdmin && codes.length > 0,
    gcTime: 0,
  });
  useEffect(() => { setRevealed(new Set()); }, [r.rows, user?.id]);
  const banks = isAdmin ? bankQuery.data || {} : {};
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
    "Account Holder Name": banks[row.user_id]?.account_holder_name || "—",
    "Account Number": maskAccountNumber(banks[row.user_id]?.account_number),
    "IFSC Code": banks[row.user_id]?.ifsc_code || "—",
    "Total Pairs": row.pair_count,
    "Pair Commission": row.pair_commission,
    "Gross Commission": row.gross_commission,
    Deduction: row.deduction,
    "Net Commission": row.net_commission,
    "Paid Amount": row.paid_amount,
    "Pending Amount": row.pending_amount,
    "Remaining Payable (Wallet)": row.wallet_balance,
  }));

  return (
    <AdminLayout>
      <div className="w-[calc(100vw-2rem)] md:w-[calc(100vw-3rem)] lg:w-[calc(100vw-240px-3rem)] min-w-0 [&_.flex.gap-2]:flex-wrap">
      <PageHeader
        title="Commission History"
        subtitle="Partner commissions and existing bank details for the selected period."
      />
      <ReportToolbar
        period={r.period} onPeriodChange={r.setPeriod}
        from={r.from} to={r.to} onFromChange={r.setFrom} onToChange={r.setTo}
        range={r.range} exportRows={exportRows} exportName="Weekly_Commission_Report"
        onRefresh={() => { setRevealed(new Set()); r.reload(); if (codes.length) bankQuery.refetch(); }} loading={r.loading || bankQuery.isFetching}
      />
      {r.error && <p className="text-sm text-red-600 mb-4">{r.error}</p>}
      {bankQuery.isError && <p role="alert" className="text-sm text-destructive mb-4">Bank details could not be loaded. Refresh to retry; commission figures are unchanged.</p>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <StatCard label="Total Commission Created" value={inr(s.total_commission)} icon={IndianRupee} />
        <StatCard label="Pair Matching Commission" value={inr(s.pair_matching)} icon={Layers} />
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

      <div className="bg-white border border-[#E5E7EB] rounded-lg max-w-[calc(100vw-2rem)] md:max-w-[calc(100vw-3rem)] lg:max-w-[calc(100vw-240px-3rem)]">
        <div className="p-4 border-b border-[#F3F4F6] print:hidden space-y-2">
          <div className="relative max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
            <Input className="pl-9" placeholder="Search User ID or name…" value={q}
              onChange={(e) => setQ(e.target.value)} />
          </div>
          <p className="text-xs text-muted-foreground">Account numbers are masked by default. Reveal only when needed for bank verification. CSV and Excel exports stay masked.</p>
        </div>
        <div className="overflow-x-auto" role="region" aria-label="Commission History table" tabIndex={0}>
          <table className="w-full min-w-[1700px] text-sm">
            <thead className="bg-[#F9FAFB] text-[#6B7280]">
              <tr>
                {["User ID", "User Name", "Account Holder Name", "Account Number", "IFSC Code", "Total Pairs", "Pair Commission",
                  "Gross Commission", "Deduction", "Net Commission", "Paid", "Pending", "Remaining Payable"].map((h) => (
                  <th key={h} scope="col" className="text-left px-3 py-2 font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {r.loading ? (
                <tr><td colSpan={13} className="text-center py-10 text-[#6B7280]">Loading…</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={13} className="text-center py-10 text-[#6B7280]">No commission activity in this period</td></tr>
              ) : rows.map((row: any) => (
                <tr key={row.user_id} className="border-t border-[#F3F4F6] hover:bg-muted/30">
                  <td className="px-3 py-2 font-medium">{row.user_id}</td>
                  <td className="px-3 py-2">{row.user_name}</td>
                  <td className="px-3 py-2">{banks[row.user_id]?.account_holder_name || (bankQuery.isLoading ? "Loading…" : "—")}</td>
                  <td className="px-3 py-2 whitespace-nowrap font-mono">
                    <span className="print:hidden">{revealed.has(row.user_id) && isAdmin ? banks[row.user_id]?.account_number : maskAccountNumber(banks[row.user_id]?.account_number)}</span>
                    <span className="hidden print:inline">{maskAccountNumber(banks[row.user_id]?.account_number)}</span>
                    {isAdmin && banks[row.user_id]?.account_number && <Button
                      size="sm" variant="ghost" className="ml-2 print:hidden"
                      aria-label={`${revealed.has(row.user_id) ? "Hide" : "Reveal"} account number for ${row.user_id}`}
                      aria-pressed={revealed.has(row.user_id)}
                      onClick={() => setRevealed(previous => {
                        const next = new Set(previous);
                        if (next.has(row.user_id)) next.delete(row.user_id); else next.add(row.user_id);
                        return next;
                      })}>{revealed.has(row.user_id) ? "Hide" : "Reveal"}</Button>}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap font-mono">{banks[row.user_id]?.ifsc_code || "—"}</td>
                  <td className="px-3 py-2">{row.pair_count}</td>
                  <td className="px-3 py-2">{inr(row.pair_commission)}</td>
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
      </div>
    </AdminLayout>
  );
};

export default AdminWeeklyCommission;
