import { useCallback, useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import PageHeader from "@/components/admin/ui/PageHeader";
import StatCard from "@/components/admin/ui/StatCard";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { exportToCSV, exportToExcel } from "@/lib/exportUtils";
import { inr } from "@/lib/reportPeriod";
import { cn } from "@/lib/utils";
import {
  ShieldCheck, AlertTriangle, RefreshCw, Wallet, FileDown, FileSpreadsheet,
} from "lucide-react";

const AdminReconciliation = () => {
  const { toast } = useToast();
  const [issues, setIssues] = useState<any[]>([]);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await (supabase as any).rpc("admin_finance_reconciliation");
    if (error) toast({ title: "Failed", description: error.message, variant: "destructive" });
    setIssues(data?.issues ?? []);
    setCheckedAt(data?.checked_at ?? null);
    setLoading(false);
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const recalcAll = async () => {
    setBusy(true);
    const { data, error } = await (supabase as any).rpc("admin_recalc_all_main_wallets");
    setBusy(false);
    if (error) toast({ title: "Failed", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Wallets recalculated", description: `${data?.updated ?? 0} wallet(s) refreshed` });
      load();
    }
  };

  const critical = issues.filter((i) => i.severity === "critical");
  const warnings = issues.filter((i) => i.severity !== "critical");

  const exportRows = issues.map((i) => ({
    Issue: i.issue,
    Severity: i.severity,
    "User ID": i.user_id,
    "User Name": i.user_name,
    Reference: i.reference || "—",
    Expected: i.expected,
    Actual: i.actual,
    Difference: i.difference,
    "Suggested Action": i.action,
  }));

  return (
    <AdminLayout>
      <PageHeader
        title="Finance Reconciliation"
        subtitle="Automatic checks across commissions, wallets, ledger entries and withdrawals."
        actions={
          <>
            <Button size="sm" variant="outline" onClick={load} disabled={loading}>
              <RefreshCw className={cn("w-4 h-4 mr-1", loading && "animate-spin")} /> Re-check
            </Button>
            <Button size="sm" onClick={recalcAll} disabled={busy}>
              <Wallet className="w-4 h-4 mr-1" /> Recalculate All Wallets
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <StatCard label="Total Issues" value={issues.length} icon={AlertTriangle}
          tone={issues.length ? "negative" : "positive"} />
        <StatCard label="Critical" value={critical.length} icon={AlertTriangle}
          tone={critical.length ? "negative" : "positive"} />
        <StatCard label="Warnings" value={warnings.length} icon={AlertTriangle} />
        <StatCard label="Last Checked"
          value={checkedAt ? new Date(checkedAt).toLocaleTimeString() : "—"} icon={ShieldCheck} />
      </div>

      <div className="bg-white border border-[#E5E7EB] rounded-lg">
        <div className="p-4 flex items-center justify-between border-b border-[#F3F4F6] print:hidden">
          <p className="text-sm text-[#6B7280]">
            Historical records are never deleted — fixes are applied as correction entries.
          </p>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => exportToCSV(exportRows, "Reconciliation")}>
              <FileDown className="w-4 h-4 mr-1" /> CSV
            </Button>
            <Button size="sm" variant="outline" onClick={() => exportToExcel(exportRows, "Reconciliation")}>
              <FileSpreadsheet className="w-4 h-4 mr-1" /> Excel
            </Button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#F9FAFB] text-[#6B7280]">
              <tr>
                {["Severity", "Issue", "User ID", "User Name", "Reference", "Expected",
                  "Actual", "Difference", "Suggested Action"].map((h) => (
                  <th key={h} className="text-left px-3 py-2 font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} className="text-center py-10 text-[#6B7280]">Running checks…</td></tr>
              ) : issues.length === 0 ? (
                <tr><td colSpan={9} className="text-center py-10 text-[#15803D]">
                  All financial records are consistent.
                </td></tr>
              ) : issues.map((i, idx) => (
                <tr key={idx} className="border-t border-[#F3F4F6]">
                  <td className="px-3 py-2">
                    <span className={cn("px-2 py-0.5 rounded text-xs capitalize",
                      i.severity === "critical" ? "bg-[#FEE2E2] text-[#B91C1C]" : "bg-[#FEF9C3] text-[#92400E]")}>
                      {i.severity}
                    </span>
                  </td>
                  <td className="px-3 py-2">{i.issue}</td>
                  <td className="px-3 py-2">{i.user_id}</td>
                  <td className="px-3 py-2">{i.user_name}</td>
                  <td className="px-3 py-2 font-mono text-xs">{i.reference || "—"}</td>
                  <td className="px-3 py-2">{inr(i.expected)}</td>
                  <td className="px-3 py-2">{inr(i.actual)}</td>
                  <td className="px-3 py-2 text-red-600">{inr(i.difference)}</td>
                  <td className="px-3 py-2 text-xs">{i.action}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  );
};

export default AdminReconciliation;
