import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { BarChart3, FileDown, FileSpreadsheet, Search } from "lucide-react";
import { exportToExcel, exportToPDF } from "@/lib/exportUtils";

type Tab = "pv" | "pair" | "position" | "rank" | "sales" | "matching" | "withdrawal";

const REPORTS: { key: Tab; label: string }[] = [
  { key: "pv", label: "Total PV" },
  { key: "pair", label: "Total Pair Income" },
  { key: "position", label: "Position Wise" },
  { key: "rank", label: "Rank Achievement" },
  { key: "sales", label: "Package Sales" },
  { key: "matching", label: "Matching Income" },
  { key: "withdrawal", label: "Withdrawals" },
];

const AdminMlmReports = () => {
  const [tab, setTab] = useState<Tab>("pv");
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");

  const fetchData = async () => {
    setLoading(true);
    let rows: any[] = [];
    if (tab === "pv") {
      const { data } = await supabase.from("orders").select("order_number,user_id,total_pv,created_at").gt("total_pv", 0).order("created_at", { ascending: false }).limit(1000);
      rows = (data || []).map((r) => ({ "Order #": r.order_number, "User ID": r.user_id, PV: r.total_pv, Date: new Date(r.created_at).toLocaleDateString() }));
    } else if (tab === "pair" || tab === "matching") {
      const { data } = await supabase.from("mlm_matching_income_logs").select("user_id,pairs_matched,matching_pv,gross_amount,admin_charge,tds_amount,net_amount,created_at").order("created_at", { ascending: false }).limit(1000);
      rows = (data || []).map((r) => ({ "User ID": r.user_id, Pairs: r.pairs_matched, "Matching PV": r.matching_pv, Gross: r.gross_amount, "Admin Chg": r.admin_charge, TDS: r.tds_amount, Net: r.net_amount, Date: new Date(r.created_at).toLocaleDateString() }));
    } else if (tab === "position" || tab === "rank") {
      const { data } = await supabase.from("mlm_position_history").select("user_id,from_position,to_position,pair_count,reward_paid,upgraded_at").order("upgraded_at", { ascending: false }).limit(1000);
      rows = (data || []).map((r) => ({ "User ID": r.user_id, From: r.from_position || "—", To: r.to_position, Pairs: r.pair_count, Reward: r.reward_paid, Date: new Date(r.upgraded_at).toLocaleDateString() }));
    } else if (tab === "sales") {
      const { data } = await supabase.from("mlm_package_purchases").select("user_id,package_name,amount,pv,payment_status,created_at").order("created_at", { ascending: false }).limit(1000);
      rows = (data || []).map((r) => ({ "User ID": r.user_id, Package: r.package_name, Amount: r.amount, PV: r.pv, Status: r.payment_status, Date: new Date(r.created_at).toLocaleDateString() }));
    } else if (tab === "withdrawal") {
      const { data } = await supabase.from("payout_requests").select("user_id,amount,status,created_at,paid_at").order("created_at", { ascending: false }).limit(1000);
      rows = (data || []).map((r) => ({ "User ID": r.user_id, Amount: r.amount, Status: r.status, Created: new Date(r.created_at).toLocaleDateString(), Paid: r.paid_at ? new Date(r.paid_at).toLocaleDateString() : "—" }));
    }
    setData(rows);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [tab]);

  const filtered = data.filter((r) => JSON.stringify(r).toLowerCase().includes(query.toLowerCase()));
  const cols = data[0] ? Object.keys(data[0]) : [];
  const total = filtered.reduce((sum, r) => sum + (Number((r as any).Net ?? (r as any).Amount ?? (r as any).PV) || 0), 0);

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <h1 className="font-display text-2xl font-bold flex items-center gap-2"><BarChart3 className="w-6 h-6" /> MLM Reports Center</h1>
        <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
          <TabsList className="flex-wrap h-auto">
            {REPORTS.map((r) => <TabsTrigger key={r.key} value={r.key}>{r.label}</TabsTrigger>)}
          </TabsList>
          {REPORTS.map((r) => (
            <TabsContent key={r.key} value={r.key} className="space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="relative max-w-sm flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
                  <Input className="pl-9" placeholder="Search…" value={query} onChange={(e) => setQuery(e.target.value)} />
                </div>
                <div className="text-sm text-muted-foreground">Total: <span className="font-bold text-foreground">{filtered.length}</span> rows · Sum: <span className="font-bold text-foreground">₹{total.toLocaleString()}</span></div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => exportToExcel(filtered, r.label.replace(/ /g, "_"))}><FileSpreadsheet className="w-4 h-4 mr-1" /> Excel</Button>
                  <Button size="sm" variant="outline" onClick={() => exportToPDF(r.label, cols, filtered.map((row) => cols.map((c) => row[c])), r.label.replace(/ /g, "_"))}><FileDown className="w-4 h-4 mr-1" /> PDF</Button>
                </div>
              </div>
              <Card><CardContent className="p-0 overflow-x-auto">
                {loading ? <p className="text-center py-8 text-muted-foreground">Loading…</p> : (
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40"><tr>{cols.map((c) => <th key={c} className="text-left p-3">{c}</th>)}</tr></thead>
                    <tbody>
                      {filtered.slice(0, 200).map((row, i) => (
                        <tr key={i} className="border-t border-border">{cols.map((c) => <td key={c} className="p-3">{String(row[c])}</td>)}</tr>
                      ))}
                      {!filtered.length && <tr><td colSpan={cols.length || 1} className="text-center py-8 text-muted-foreground">No data</td></tr>}
                    </tbody>
                  </table>
                )}
              </CardContent></Card>
              {filtered.length > 200 && <p className="text-xs text-muted-foreground text-center">Showing 200 of {filtered.length}. Export to see all.</p>}
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </AdminLayout>
  );
};
export default AdminMlmReports;
