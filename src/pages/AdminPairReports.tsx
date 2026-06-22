import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { BarChart3, FileDown, FileSpreadsheet } from "lucide-react";
import { exportToExcel, exportToPDF } from "@/lib/exportUtils";

type Bucket = "daily" | "weekly" | "monthly";

const bucketKey = (d: Date, b: Bucket) => {
  if (b === "daily") return d.toISOString().slice(0, 10);
  if (b === "monthly") return d.toISOString().slice(0, 7);
  // weekly: ISO year-week
  const tmp = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = (tmp.getUTCDay() + 6) % 7;
  tmp.setUTCDate(tmp.getUTCDate() - dayNum + 3);
  const firstThu = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 4));
  const week = 1 + Math.round(((tmp.getTime() - firstThu.getTime()) / 86400000 - 3 + ((firstThu.getUTCDay() + 6) % 7)) / 7);
  return `${tmp.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
};

const AdminPairReports = () => {
  const [tab, setTab] = useState<Bucket>("daily");
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    supabase.from("mlm_matching_income_logs")
      .select("user_id,pairs_matched,matching_pv,net_amount,gross_amount,created_at")
      .order("created_at", { ascending: false })
      .limit(5000)
      .then(({ data }) => { setLogs(data || []); setLoading(false); });
  }, []);

  const aggregated = useMemo(() => {
    const map = new Map<string, { bucket: string; pairs: number; amount: number; rows: number }>();
    for (const l of logs) {
      const k = bucketKey(new Date(l.created_at), tab);
      const cur = map.get(k) || { bucket: k, pairs: 0, amount: 0, rows: 0 };
      cur.pairs += Number(l.pairs_matched || 0);
      cur.amount += Number(l.net_amount || 0);
      cur.rows += 1;
      map.set(k, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.bucket.localeCompare(a.bucket));
  }, [logs, tab]);

  const labelFor = (b: Bucket) =>
    b === "daily" ? "Date" : b === "weekly" ? "Week" : "Month";

  const exportRows = aggregated.map(r => ({
    [labelFor(tab)]: r.bucket, Pairs: r.pairs, "Commission ₹": r.amount, Entries: r.rows,
  }));

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <h1 className="font-display text-2xl font-bold flex items-center gap-2">
          <BarChart3 className="w-6 h-6" /> Pair Matching Reports
        </h1>

        <Tabs value={tab} onValueChange={v => setTab(v as Bucket)}>
          <TabsList>
            <TabsTrigger value="daily">Daily</TabsTrigger>
            <TabsTrigger value="weekly">Weekly</TabsTrigger>
            <TabsTrigger value="monthly">Monthly</TabsTrigger>
          </TabsList>
          {(["daily", "weekly", "monthly"] as Bucket[]).map(b => (
            <TabsContent key={b} value={b} className="space-y-4">
              <div className="flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => exportToExcel(exportRows, `pair_${b}_report`)}>
                  <FileSpreadsheet className="w-4 h-4 mr-1" /> Excel
                </Button>
                <Button variant="outline" size="sm" onClick={() => exportToPDF(
                  `${b[0].toUpperCase() + b.slice(1)} Pair Report`,
                  [labelFor(b), "Pairs", "Commission ₹", "Entries"],
                  exportRows.map(r => Object.values(r) as any),
                  `pair_${b}_report`,
                )}><FileDown className="w-4 h-4 mr-1" /> PDF</Button>
              </div>
              <Card><CardContent className="p-0 overflow-x-auto">
                {loading ? (
                  <p className="text-center py-8 text-muted-foreground">Loading…</p>
                ) : (
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40">
                      <tr>
                        <th className="text-left p-3">{labelFor(b)}</th>
                        <th className="text-right p-3">Pairs Matched</th>
                        <th className="text-right p-3">Commission</th>
                        <th className="text-right p-3">Entries</th>
                      </tr>
                    </thead>
                    <tbody>
                      {aggregated.map(r => (
                        <tr key={r.bucket} className="border-t border-border">
                          <td className="p-3 font-mono">{r.bucket}</td>
                          <td className="p-3 text-right">{r.pairs}</td>
                          <td className="p-3 text-right font-bold text-primary">₹{r.amount}</td>
                          <td className="p-3 text-right text-muted-foreground">{r.rows}</td>
                        </tr>
                      ))}
                      {!aggregated.length && (
                        <tr><td colSpan={4} className="text-center py-8 text-muted-foreground">No data</td></tr>
                      )}
                    </tbody>
                  </table>
                )}
              </CardContent></Card>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </AdminLayout>
  );
};
export default AdminPairReports;
