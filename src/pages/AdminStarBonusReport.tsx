import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Star, FileSpreadsheet, FileDown, RefreshCw, Search } from "lucide-react";
import { exportToExcel, exportToPDF } from "@/lib/exportUtils";

const d = (v?: string) => (v ? new Date(v).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" }) : "—");
const vr = (s?: string) => s === "credited" ? "default" : s === "expired" ? "destructive" : "secondary";

export default function AdminStarBonusReport() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const load = async () => {
    setLoading(true);
    const { data } = await supabase.rpc("admin_star_bonus_report" as any);
    setRows((data as any[]) || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const f = rows.filter(r => !q || (r.member_code || "").toLowerCase().includes(q.toLowerCase()) || (r.full_name || "").toLowerCase().includes(q.toLowerCase()));
  const exp = f.map(r => ({
    "Distributor ID": r.member_code, Name: r.full_name || "—", "Join Date": d(r.join_at),
    "Rising Star": r.rising_status, "Rising ₹": r.rising_amount,
    "Left Star ID": r.left_star_code || "—", "Left Status": r.left_star_status || "—",
    "Right Star ID": r.right_star_code || "—", "Right Status": r.right_star_status || "—",
    "Shining Star": r.shining_status, "Shining ₹": r.shining_amount, "Total ₹": r.total_bonus,
    "Qualified": d(r.shining_qualified_at || r.rising_qualified_at),
    "Credited": d(r.shining_credited_at || r.rising_credited_at),
    "Txn ID": [r.rising_txn_id, r.shining_txn_id].filter(Boolean).join(" / ") || "—",
  }));

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="font-display text-2xl font-bold flex items-center gap-2"><Star className="w-6 h-6" /> Star Bonus Report</h1>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={load}><RefreshCw className="w-4 h-4 mr-1" /> Refresh</Button>
            <Button variant="outline" size="sm" onClick={() => exportToExcel(exp, "star_bonus_report")}><FileSpreadsheet className="w-4 h-4 mr-1" /> Excel</Button>
            <Button variant="outline" size="sm" onClick={() => exportToPDF("Star Bonus Report", Object.keys(exp[0] || { "Distributor ID": "" }), exp.map(r => Object.values(r) as any), "star_bonus_report")}><FileDown className="w-4 h-4 mr-1" /> PDF</Button>
          </div>
        </div>
        <div className="relative max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search ID or name" value={q} onChange={e => setQ(e.target.value)} />
        </div>
        <Card><CardContent className="p-0 overflow-x-auto">
          {loading ? <p className="text-center py-8 text-muted-foreground">Loading…</p> : (
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs"><tr>
                {["Distributor ID","Name","Join","Rising Star","₹","Left Star","Right Star","Shining Star","₹","Total","Credited","Txn"].map((h, i) => <th key={i} className="text-left p-2">{h}</th>)}
              </tr></thead>
              <tbody>
                {f.map(r => (
                  <tr key={r.member_code} className="border-t border-border">
                    <td className="p-2 font-mono text-xs">{r.member_code}</td>
                    <td className="p-2">{r.full_name || "—"}</td>
                    <td className="p-2 text-xs">{d(r.join_at)}</td>
                    <td className="p-2"><Badge variant={vr(r.rising_status) as any}>{r.rising_status}</Badge></td>
                    <td className="p-2">₹{r.rising_amount}</td>
                    <td className="p-2 text-xs">{r.left_star_code ? `${r.left_star_code} (${r.left_star_status})` : "—"}</td>
                    <td className="p-2 text-xs">{r.right_star_code ? `${r.right_star_code} (${r.right_star_status})` : "—"}</td>
                    <td className="p-2"><Badge variant={vr(r.shining_status) as any}>{r.shining_status}</Badge></td>
                    <td className="p-2">₹{r.shining_amount}</td>
                    <td className="p-2 font-bold">₹{r.total_bonus}</td>
                    <td className="p-2 text-xs">{d(r.shining_credited_at || r.rising_credited_at)}</td>
                    <td className="p-2 font-mono text-[10px]">{(r.shining_txn_id || r.rising_txn_id || "—").toString().slice(0, 8)}</td>
                  </tr>
                ))}
                {!f.length && <tr><td colSpan={12} className="text-center py-8 text-muted-foreground">No members in the Star Bonus programme yet</td></tr>}
              </tbody>
            </table>
          )}
        </CardContent></Card>
      </div>
    </AdminLayout>
  );
}
