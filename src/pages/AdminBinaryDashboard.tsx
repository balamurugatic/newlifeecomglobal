import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Activity, FileDown, FileSpreadsheet, RefreshCw, Search } from "lucide-react";
import { exportToExcel, exportToPDF } from "@/lib/exportUtils";

type Row = {
  member_id: string;
  user_id: string;
  member_code: string;
  full_name: string;
  package: string;
  package_pv: number;
  left_members: number;
  right_members: number;
  matched_pairs: number;
  cf_left: number;
  cf_right: number;
  today_pairs: number;
  today_commission: number;
  total_pairs: number;
  total_commission: number;
  paid_commission: number;
  pending_commission: number;
};

type BankInfo = {
  account_holder_name?: string;
  bank_name?: string;
  account_number?: string;
  ifsc_code?: string;
  upi_id?: string;
  status?: string;
};

const AdminBinaryDashboard = () => {


  const [rows, setRows] = useState<Row[]>([]);
  const [banks, setBanks] = useState<Record<string, BankInfo>>({});
  const [loading, setLoading] = useState(true);
  const [rebuilding, setRebuilding] = useState(false);
  const [q, setQ] = useState("");
  const [showBank, setShowBank] = useState(false);
  const { toast } = useToast();

  const load = async () => {
    setLoading(true);
    const [{ data, error }, { data: bankRows }] = await Promise.all([
      supabase.rpc("admin_binary_dashboard" as any),
      supabase.from("user_bank_details").select("user_id,account_holder_name,bank_name,account_number,ifsc_code,upi_id,status"),
    ]);
    if (error) toast({ title: error.message, variant: "destructive" });
    setRows((data as Row[]) || []);
    const map: Record<string, BankInfo> = {};
    (bankRows || []).forEach((b: any) => { map[b.user_id] = b; });
    setBanks(map);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const rebuild = async () => {
    if (!confirm("Rebuild all pair-matching history? This wipes prior binary_matching credits & logs, then replays every member with the new engine.")) return;
    setRebuilding(true);
    const { data, error } = await supabase.rpc("rebuild_all_pair_matching" as any);
    setRebuilding(false);
    if (error) return toast({ title: error.message, variant: "destructive" });
    toast({ title: "Rebuild complete", description: JSON.stringify(data) });
    load();
  };

  const filtered = rows.filter(r =>
    !q || r.member_code?.toLowerCase().includes(q.toLowerCase()) ||
    r.full_name?.toLowerCase().includes(q.toLowerCase())
  );

  const exportRows = filtered.map(r => {
    const b = banks[r.user_id] || {};
    return {
      "User ID": r.member_code,
      Name: r.full_name,
      "Pkg PV": r.package_pv,
      "Left": r.left_members,
      "Right": r.right_members,
      "Matched Pairs": r.matched_pairs,
      "Total ₹": r.total_commission,
      "Paid ₹": r.paid_commission,
      "Pending ₹": r.pending_commission,
      "A/C Holder": b.account_holder_name || "—",
      "Bank": b.bank_name || "—",
      "A/C Number": b.account_number || "—",
      "IFSC": b.ifsc_code || "—",
      "UPI": b.upi_id || "—",
      "KYC Bank": b.status || "—",
    };
  });

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <Activity className="w-6 h-6" /> Binary Commission Dashboard
          </h1>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={load}><RefreshCw className="w-4 h-4 mr-1" /> Refresh</Button>
            <Button variant="outline" size="sm" onClick={() => exportToExcel(exportRows, "binary_commission")}>
              <FileSpreadsheet className="w-4 h-4 mr-1" /> Excel
            </Button>
            <Button variant={showBank ? "default" : "outline"} size="sm" onClick={() => setShowBank(s => !s)}>
              {showBank ? "Hide Bank" : "Show Bank"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => exportToPDF(
              "Binary Commission + Bank Details",
              Object.keys(exportRows[0] || { "User ID": "" }),
              exportRows.map(r => Object.values(r) as any),
              "binary_commission_bank",
            )}><FileDown className="w-4 h-4 mr-1" /> PDF</Button>
            <Button onClick={rebuild} disabled={rebuilding} variant="destructive" size="sm">
              {rebuilding ? "Rebuilding…" : "Rebuild Pair History"}
            </Button>
          </div>
        </div>

        <div className="relative max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search by member code or name…" value={q} onChange={e => setQ(e.target.value)} />
        </div>

        <Card><CardContent className="p-0 overflow-x-auto">
          {loading ? (
            <p className="text-center py-8 text-muted-foreground">Loading…</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs">
                <tr>
                  <th className="text-left p-2">User ID</th>
                  <th className="text-left p-2">Name</th>
                  <th className="text-right p-2">PV</th>
                  <th className="text-right p-2">Left</th>
                  <th className="text-right p-2">Right</th>
                  <th className="text-right p-2">Pairs</th>
                  <th className="text-right p-2">Today ₹</th>
                  <th className="text-right p-2">Total ₹</th>
                  <th className="text-right p-2">Pending ₹</th>
                  {showBank && <>
                    <th className="text-left p-2">A/C Holder</th>
                    <th className="text-left p-2">Bank</th>
                    <th className="text-left p-2">A/C No.</th>
                    <th className="text-left p-2">IFSC</th>
                    <th className="text-left p-2">UPI</th>
                    <th className="text-left p-2">KYC</th>
                  </>}
                </tr>
              </thead>
              <tbody>
                {filtered.map(r => {
                  const b = banks[r.user_id] || {};
                  return (
                    <tr key={r.member_id} className="border-t border-border hover:bg-muted/20">
                      <td className="p-2 font-mono text-xs">{r.member_code}</td>
                      <td className="p-2">{r.full_name}</td>
                      <td className="p-2 text-right">{r.package_pv}</td>
                      <td className="p-2 text-right">{r.left_members}</td>
                      <td className="p-2 text-right">{r.right_members}</td>
                      <td className="p-2 text-right font-bold text-primary">{r.matched_pairs}</td>
                      <td className="p-2 text-right">₹{r.today_commission}</td>
                      <td className="p-2 text-right font-bold">₹{r.total_commission}</td>
                      <td className="p-2 text-right text-amber-600">₹{r.pending_commission}</td>
                      {showBank && <>
                        <td className="p-2 text-xs">{b.account_holder_name || "—"}</td>
                        <td className="p-2 text-xs">{b.bank_name || "—"}</td>
                        <td className="p-2 text-xs font-mono">{b.account_number || "—"}</td>
                        <td className="p-2 text-xs font-mono">{b.ifsc_code || "—"}</td>
                        <td className="p-2 text-xs">{b.upi_id || "—"}</td>
                        <td className="p-2 text-xs">{b.status || "—"}</td>
                      </>}
                    </tr>
                  );
                })}
                {!filtered.length && (
                  <tr><td colSpan={showBank ? 15 : 9} className="text-center py-8 text-muted-foreground">No data</td></tr>
                )}
              </tbody>
            </table>
          )}
        </CardContent></Card>
      </div>
    </AdminLayout>
  );
};
export default AdminBinaryDashboard;
