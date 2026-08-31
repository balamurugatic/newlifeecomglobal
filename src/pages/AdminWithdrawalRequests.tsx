import { useCallback, useEffect, useMemo, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import PageHeader from "@/components/admin/ui/PageHeader";
import StatCard from "@/components/admin/ui/StatCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { exportToCSV, exportToExcel } from "@/lib/exportUtils";
import { inr } from "@/lib/reportPeriod";
import { cn } from "@/lib/utils";
import {
  Wallet, Clock, CheckCircle, XCircle, IndianRupee, Search, RefreshCw,
  FileDown, FileSpreadsheet, Undo2, Printer,
} from "lucide-react";

type Req = {
  id: string; user_id: string; amount: number; status: string;
  bank_name: string | null; account_number: string | null; ifsc_code: string | null;
  upi_id: string | null; admin_notes: string | null; failure_reason: string | null;
  payment_method: string | null; payment_reference: string | null;
  wallet_deducted: boolean; wallet_released: boolean;
  created_at: string; approved_at: string | null; paid_at: string | null;
};

const STATUSES = ["all", "pending", "processing", "approved", "paid", "failed", "rejected", "cancelled"] as const;
type S = (typeof STATUSES)[number];

const badge = (s: string) =>
  s === "paid" ? "bg-[#DCFCE7] text-[#15803D]"
    : s === "pending" ? "bg-[#FEF9C3] text-[#92400E]"
    : s === "processing" || s === "approved" ? "bg-[#DBEAFE] text-[#1D4ED8]"
    : s === "failed" ? "bg-[#FEE2E2] text-[#B91C1C]"
    : "bg-[#F3F4F6] text-[#374151]";

type Action = "approved" | "paid" | "failed" | "rejected" | "release";

const ACTION_LABEL: Record<Action, string> = {
  approved: "Approve (reserve funds)",
  paid: "Mark as Paid",
  failed: "Mark as Failed",
  rejected: "Reject request",
  release: "Release hold back to wallet",
};

const AdminWithdrawalRequests = () => {
  const { toast } = useToast();
  const [rows, setRows] = useState<Req[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [balances, setBalances] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<S>("pending");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [dlg, setDlg] = useState<{ req: Req; action: Action } | null>(null);
  const [note, setNote] = useState("");
  const [reference, setReference] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const [{ data: w }, { data: p }, { data: m }, { data: wa }] = await Promise.all([
      (supabase as any).from("withdrawal_requests").select("*").order("created_at", { ascending: false }),
      supabase.from("profiles").select("user_id, full_name"),
      supabase.from("mlm_members").select("user_id, member_code"),
      supabase.from("wallets").select("user_id, balance"),
    ]);
    setRows((w || []) as Req[]);
    const n: Record<string, string> = {};
    (p || []).forEach((x: any) => { n[x.user_id] = x.full_name; });
    const c: Record<string, string> = {};
    (m || []).forEach((x: any) => { c[x.user_id] = x.member_code; });
    const b: Record<string, number> = {};
    (wa || []).forEach((x: any) => { b[x.user_id] = Number(x.balance || 0); });
    setNames(n); setCodes(c); setBalances(b);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (status !== "all" && r.status !== status) return false;
      if (!t) return true;
      return `${codes[r.user_id] || ""} ${names[r.user_id] || ""} ${r.payment_reference || ""}`
        .toLowerCase().includes(t);
    });
  }, [rows, status, q, names, codes]);

  const sum = (s: string[]) =>
    rows.filter((r) => s.includes(r.status)).reduce((a, r) => a + Number(r.amount), 0);

  const exportRows = filtered.map((r) => ({
    "Requested On": new Date(r.created_at).toLocaleString(),
    "User ID": codes[r.user_id] || r.user_id.slice(0, 8),
    "User Name": names[r.user_id] || "—",
    Amount: r.amount,
    Status: r.status,
    "Wallet Balance": balances[r.user_id] ?? 0,
    "Bank / UPI": r.bank_name ? `${r.bank_name} ${r.account_number} ${r.ifsc_code}` : r.upi_id || "—",
    "Payment Method": r.payment_method || "—",
    "Payment Reference": r.payment_reference || "—",
    "Funds Held": r.wallet_deducted && !r.wallet_released ? "Yes" : "No",
    "Approved At": r.approved_at ? new Date(r.approved_at).toLocaleString() : "—",
    "Paid At": r.paid_at ? new Date(r.paid_at).toLocaleString() : "—",
    Notes: r.admin_notes || r.failure_reason || "—",
  }));

  const openDlg = (req: Req, action: Action) => {
    setDlg({ req, action });
    setNote("");
    setReference(req.payment_reference || "");
  };

  const confirm = async () => {
    if (!dlg) return;
    setBusy(true);
    const { req, action } = dlg;
    try {
      if (action === "release") {
        const { data, error } = await (supabase as any).rpc("admin_release_withdrawal_hold", {
          p_request_id: req.id, p_reason: note || null,
        });
        if (error) throw error;
        toast({
          title: data?.skipped ? "Nothing to release" : "Hold released",
          description: data?.skipped ? "" : `${inr(data?.released)} returned to wallet`,
        });
      } else {
        if (action === "paid" && reference.trim()) {
          await (supabase as any).from("withdrawal_requests")
            .update({ payment_reference: reference.trim() }).eq("id", req.id);
        }
        const { data, error } = await (supabase as any).rpc("admin_process_withdrawal", {
          p_request_id: req.id, p_status: action, p_notes: note || null,
        });
        if (error) throw error;
        if (data?.skipped) {
          toast({ title: "No change applied", description: `${data.skipped} (current: ${data.status})`, variant: "destructive" });
        } else {
          toast({ title: `Withdrawal ${action}` });
        }
      }
      setDlg(null);
      await load();
    } catch (e: any) {
      toast({ title: "Action failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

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

  const bal = dlg ? (balances[dlg.req.user_id] ?? 0) : 0;

  return (
    <AdminLayout>
      <PageHeader
        title="Withdrawal Management"
        subtitle="Approve, pay, fail or reject user withdrawals — every action is ledgered and idempotent."
        actions={
          <>
            <Button size="sm" variant="outline" onClick={load} disabled={loading}>
              <RefreshCw className={cn("w-4 h-4 mr-1", loading && "animate-spin")} /> Refresh
            </Button>
            <Button size="sm" variant="outline" onClick={recalcAll} disabled={busy}>
              <Wallet className="w-4 h-4 mr-1" /> Recalculate Wallets
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <StatCard label="Pending Requests" value={rows.filter((r) => r.status === "pending").length}
          delta={inr(sum(["pending"]))} icon={Clock} />
        <StatCard label="Approved / Processing" value={inr(sum(["approved", "processing"]))} icon={CheckCircle} />
        <StatCard label="Total Paid" value={inr(sum(["paid"]))} icon={IndianRupee} tone="positive" />
        <StatCard label="Failed (funds still held)"
          value={inr(rows.filter((r) => r.status === "failed" && r.wallet_deducted && !r.wallet_released)
            .reduce((a, r) => a + Number(r.amount), 0))}
          icon={XCircle} tone="negative" />
      </div>

      <div className="bg-white border border-[#E5E7EB] rounded-lg">
        <div className="p-4 flex flex-wrap gap-2 items-center border-b border-[#F3F4F6] print:hidden">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
            <Input className="pl-9" placeholder="Search User ID, name or reference…" value={q}
              onChange={(e) => setQ(e.target.value)} />
          </div>
          {STATUSES.map((s) => (
            <button key={s} onClick={() => setStatus(s)}
              className={cn("px-3 py-1.5 text-sm rounded-md border capitalize",
                status === s ? "bg-[#16A34A] text-white border-[#16A34A]"
                  : "bg-white text-[#374151] border-[#E5E7EB]")}>{s}</button>
          ))}
          <Button size="sm" variant="outline" onClick={() => exportToCSV(exportRows, "Withdrawal_Requests")}>
            <FileDown className="w-4 h-4 mr-1" /> CSV
          </Button>
          <Button size="sm" variant="outline" onClick={() => exportToExcel(exportRows, "Withdrawal_Requests")}>
            <FileSpreadsheet className="w-4 h-4 mr-1" /> Excel
          </Button>
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <Printer className="w-4 h-4 mr-1" /> Print
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#F9FAFB] text-[#6B7280]">
              <tr>
                {["Requested", "User ID", "User Name", "Amount", "Wallet", "Bank / UPI",
                  "Status", "Held", "Reference", "Actions"].map((h) => (
                  <th key={h} className="text-left px-3 py-2 font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={10} className="text-center py-10 text-[#6B7280]">Loading…</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={10} className="text-center py-10 text-[#6B7280]">No withdrawal requests</td></tr>
              ) : filtered.map((r) => (
                <tr key={r.id} className="border-t border-[#F3F4F6] align-top">
                  <td className="px-3 py-2 whitespace-nowrap">{new Date(r.created_at).toLocaleDateString()}</td>
                  <td className="px-3 py-2">{codes[r.user_id] || r.user_id.slice(0, 8)}</td>
                  <td className="px-3 py-2">{names[r.user_id] || "—"}</td>
                  <td className="px-3 py-2 font-semibold">{inr(r.amount)}</td>
                  <td className="px-3 py-2">{inr(balances[r.user_id] ?? 0)}</td>
                  <td className="px-3 py-2 text-xs max-w-[200px]">
                    {r.bank_name ? `${r.bank_name} • ${r.account_number} • ${r.ifsc_code}` : r.upi_id || "—"}
                  </td>
                  <td className="px-3 py-2">
                    <span className={cn("px-2 py-0.5 rounded text-xs capitalize", badge(r.status))}>{r.status}</span>
                  </td>
                  <td className="px-3 py-2 text-xs">
                    {r.wallet_deducted && !r.wallet_released ? <Badge variant="secondary">Held</Badge> : "—"}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">{r.payment_reference || "—"}</td>
                  <td className="px-3 py-2 print:hidden">
                    <div className="flex flex-wrap gap-1">
                      {r.status === "pending" && (
                        <>
                          <Button size="sm" className="h-7 text-xs" onClick={() => openDlg(r, "approved")}>Approve</Button>
                          <Button size="sm" variant="destructive" className="h-7 text-xs" onClick={() => openDlg(r, "rejected")}>Reject</Button>
                        </>
                      )}
                      {(r.status === "approved" || r.status === "processing") && (
                        <>
                          <Button size="sm" className="h-7 text-xs" onClick={() => openDlg(r, "paid")}>Mark Paid</Button>
                          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => openDlg(r, "failed")}>Failed</Button>
                        </>
                      )}
                      {r.status === "failed" && r.wallet_deducted && !r.wallet_released && (
                        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => openDlg(r, "release")}>
                          <Undo2 className="w-3 h-3 mr-1" /> Release
                        </Button>
                      )}
                      {r.status === "paid" && <span className="text-xs text-[#6B7280]">Completed</span>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={!!dlg} onOpenChange={(o) => !o && setDlg(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dlg ? ACTION_LABEL[dlg.action] : ""}</DialogTitle>
            <DialogDescription>
              {dlg && (
                <>
                  {names[dlg.req.user_id] || "User"} · {codes[dlg.req.user_id] || ""} — amount{" "}
                  <strong>{inr(dlg.req.amount)}</strong>. Wallet balance now {inr(bal)}
                  {dlg.action === "approved" && (
                    <> → after approval {inr(bal - Number(dlg.req.amount))}. Funds are reserved immediately.</>
                  )}
                  {dlg.action === "rejected" && <> Rejection returns any held amount to the wallet.</>}
                  {dlg.action === "paid" && <> Marking paid keeps the deduction and records the payment.</>}
                  {dlg.action === "failed" && <> Failure keeps funds on hold until you release them.</>}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          {dlg?.action === "paid" && (
            <Input placeholder="Payment reference / UTR" value={reference}
              onChange={(e) => setReference(e.target.value)} />
          )}
          <Textarea placeholder="Admin note / reason (stored in the audit log)" value={note}
            onChange={(e) => setNote(e.target.value)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDlg(null)} disabled={busy}>Cancel</Button>
            <Button onClick={confirm} disabled={busy}>{busy ? "Working…" : "Confirm"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default AdminWithdrawalRequests;
