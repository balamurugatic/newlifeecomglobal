import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GitMerge, FileDown, FileSpreadsheet, Search } from "lucide-react";
import { exportToExcel, exportToPDF } from "@/lib/exportUtils";

type Filter = "today" | "week" | "range" | "all";

const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const startOfWeek = (d: Date) => {
  const x = startOfDay(d);
  const day = x.getDay(); // 0 Sun
  const diff = (day + 6) % 7; // Mon start
  x.setDate(x.getDate() - diff);
  return x;
};

const AdminPairMatchingReport = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [pairRecs, setPairRecs] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<Record<string, any>>({});
  const [members, setMembers] = useState<Record<string, any>>({});
  const [wallets, setWallets] = useState<Record<string, number>>({});
  const [wdStatus, setWdStatus] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    (async () => {
      setLoading(true);
      const [{ data: l }, { data: p }, { data: m }, { data: w }, { data: wr }] = await Promise.all([
        supabase.from("mlm_matching_income_logs")
          .select("user_id,pairs_matched,net_amount,gross_amount,created_at")
          .order("created_at", { ascending: false })
          .limit(10000),
        supabase.from("profiles").select("user_id, full_name"),
        supabase.from("mlm_members").select("user_id, member_code"),
        supabase.from("wallets").select("user_id, balance"),
        supabase.from("withdrawal_requests").select("user_id, status, created_at")
          .order("created_at", { ascending: false }),
      ]);
      setLogs(l || []);
      const { data: pr } = await supabase.from("pair_match_records" as any)
        .select("*").order("created_at", { ascending: false }).limit(2000);
      setPairRecs((pr as any[]) || []);
      const pm: Record<string, any> = {}; (p || []).forEach((r: any) => pm[r.user_id] = r); setProfiles(pm);
      const mm: Record<string, any> = {}; (m || []).forEach((r: any) => mm[r.user_id] = r); setMembers(mm);
      const wm: Record<string, number> = {}; (w || []).forEach((r: any) => wm[r.user_id] = Number(r.balance || 0)); setWallets(wm);
      const sm: Record<string, string> = {};
      (wr || []).forEach((r: any) => { if (!sm[r.user_id]) sm[r.user_id] = r.status; });
      setWdStatus(sm);
      setLoading(false);
    })();
  }, []);

  const now = new Date();
  const rangeStart = filter === "today" ? startOfDay(now)
    : filter === "week" ? startOfWeek(now)
    : filter === "range" && from ? new Date(from) : null;
  const rangeEnd = filter === "range" && to ? (() => { const d = new Date(to); d.setHours(23, 59, 59, 999); return d; })() : null;

  const rows = useMemo(() => {
    const todayStart = startOfDay(now).getTime();
    const weekStart = startOfWeek(now).getTime();
    const map = new Map<string, { user_id: string; today: number; week: number; total: number; todayAmt: number; weekAmt: number; totalAmt: number }>();
    for (const l of logs) {
      const t = new Date(l.created_at).getTime();
      if (rangeStart && t < rangeStart.getTime()) continue;
      if (rangeEnd && t > rangeEnd.getTime()) continue;
      const cur = map.get(l.user_id) || { user_id: l.user_id, today: 0, week: 0, total: 0, todayAmt: 0, weekAmt: 0, totalAmt: 0 };
      const pairs = Number(l.pairs_matched || 0);
      const amt = Number(l.net_amount || 0);
      cur.total += pairs; cur.totalAmt += amt;
      if (t >= weekStart) { cur.week += pairs; cur.weekAmt += amt; }
      if (t >= todayStart) { cur.today += pairs; cur.todayAmt += amt; }
      map.set(l.user_id, cur);
    }
    let arr = Array.from(map.values());
    if (q.trim()) {
      const s = q.toLowerCase();
      arr = arr.filter(r =>
        (profiles[r.user_id]?.full_name || "").toLowerCase().includes(s) ||
        (members[r.user_id]?.member_code || "").toLowerCase().includes(s)
      );
    }
    return arr.sort((a, b) => b.totalAmt - a.totalAmt);
  }, [logs, filter, from, to, q, profiles, members]);

  const exportRows = rows.map(r => ({
    "User ID": members[r.user_id]?.member_code || "—",
    "Name": profiles[r.user_id]?.full_name || "—",
    "Pairs Today": r.today,
    "Pairs Week": r.week,
    "Pairs Total": r.total,
    "Commission ₹": r.totalAmt,
    "Wallet ₹": wallets[r.user_id] || 0,
    "Withdrawal": wdStatus[r.user_id] || "—",
  }));

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <h1 className="font-display text-2xl font-bold flex items-center gap-2">
          <GitMerge className="w-6 h-6" /> Pair Matching Report
        </h1>

        <Card><CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap gap-3 items-end">
            <Tabs value={filter} onValueChange={v => setFilter(v as Filter)}>
              <TabsList>
                <TabsTrigger value="today">Today</TabsTrigger>
                <TabsTrigger value="week">This Week</TabsTrigger>
                <TabsTrigger value="range">Date Range</TabsTrigger>
                <TabsTrigger value="all">All</TabsTrigger>
              </TabsList>
            </Tabs>
            {filter === "range" && (
              <>
                <div><label className="text-xs text-muted-foreground">From</label>
                  <Input type="date" value={from} onChange={e => setFrom(e.target.value)} className="w-40" /></div>
                <div><label className="text-xs text-muted-foreground">To</label>
                  <Input type="date" value={to} onChange={e => setTo(e.target.value)} className="w-40" /></div>
              </>
            )}
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input placeholder="Search by name or User ID" value={q} onChange={e => setQ(e.target.value)} className="pl-9" />
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => exportToExcel(exportRows, "pair_matching_report")}>
                <FileSpreadsheet className="w-4 h-4 mr-1" /> Excel
              </Button>
              <Button variant="outline" size="sm" onClick={() => exportToPDF(
                "Pair Matching Report",
                ["User ID", "Name", "Today", "Week", "Total", "Commission ₹", "Wallet ₹", "Withdrawal"],
                exportRows.map(r => Object.values(r) as any),
                "pair_matching_report",
              )}><FileDown className="w-4 h-4 mr-1" /> PDF</Button>
            </div>
          </div>
        </CardContent></Card>

        <Card><CardContent className="p-0 overflow-x-auto">
          {loading ? <p className="text-center py-8 text-muted-foreground">Loading…</p> : (
            <table className="w-full text-sm">
              <thead className="bg-muted/40">
                <tr>
                  <th className="text-left p-3">User ID</th>
                  <th className="text-left p-3">Name</th>
                  <th className="text-right p-3">Today</th>
                  <th className="text-right p-3">Week</th>
                  <th className="text-right p-3">Total</th>
                  <th className="text-right p-3">Commission</th>
                  <th className="text-right p-3">Wallet</th>
                  <th className="text-center p-3">Withdrawal</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(r => {
                  const st = wdStatus[r.user_id];
                  const variant = st === "approved" || st === "paid" ? "default" : st === "rejected" ? "destructive" : st === "pending" ? "secondary" : "outline";
                  return (
                    <tr key={r.user_id} className="border-t border-border">
                      <td className="p-3 font-mono">{members[r.user_id]?.member_code || "—"}</td>
                      <td className="p-3">{profiles[r.user_id]?.full_name || "—"}</td>
                      <td className="p-3 text-right">{r.today}</td>
                      <td className="p-3 text-right">{r.week}</td>
                      <td className="p-3 text-right font-semibold">{r.total}</td>
                      <td className="p-3 text-right font-bold text-primary">₹{r.totalAmt.toFixed(2)}</td>
                      <td className="p-3 text-right">₹{(wallets[r.user_id] || 0).toFixed(2)}</td>
                      <td className="p-3 text-center">
                        <Badge variant={variant as any}>{st || "—"}</Badge>
                      </td>
                    </tr>
                  );
                })}
                {!rows.length && <tr><td colSpan={8} className="text-center py-8 text-muted-foreground">No data for selected filter</td></tr>}
              </tbody>
            </table>
          )}
        </CardContent></Card>

        <h2 className="font-display text-lg font-bold">Pair History (Equal PV from both legs)</h2>
        <Card><CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40">
              <tr>
                <th className="text-left p-3">User ID</th>
                <th className="text-right p-3">Pair #</th>
                <th className="text-center p-3">Ratio</th>
                <th className="text-right p-3">Matched Left PV</th>
                <th className="text-right p-3">Matched Right PV</th>
                <th className="text-right p-3">Commission</th>
                <th className="text-center p-3">Status</th>
                <th className="text-left p-3">Date & Time</th>
              </tr>
            </thead>
            <tbody>
              {pairRecs.filter(p => !q.trim() || (members[p.user_id]?.member_code || "").toLowerCase().includes(q.toLowerCase()) || (profiles[p.user_id]?.full_name || "").toLowerCase().includes(q.toLowerCase())).map(p => (
                <tr key={p.id} className="border-t border-border">
                  <td className="p-3 font-mono">{members[p.user_id]?.member_code || "—"}</td>
                  <td className="p-3 text-right">#{p.pair_number}</td>
                  <td className="p-3 text-center"><Badge variant={p.pair_number === 1 ? "default" : "outline"}>{p.matching_ratio}</Badge></td>
                  <td className="p-3 text-right">{Number(p.left_pv_consumed || 0).toLocaleString("en-IN")}</td>
                  <td className="p-3 text-right">{Number(p.right_pv_consumed || 0).toLocaleString("en-IN")}</td>
                  <td className="p-3 text-right">₹{Number(p.commission_amount).toFixed(2)}</td>
                  <td className="p-3 text-center">{p.commission_status}</td>
                  <td className="p-3">{new Date(p.created_at).toLocaleString()}</td>
                </tr>
              ))}
              {!pairRecs.length && <tr><td colSpan={8} className="text-center py-8 text-muted-foreground">No pairs recorded under the new rule yet</td></tr>}
            </tbody>
          </table>
        </CardContent></Card>
      </div>
    </AdminLayout>
  );
};
export default AdminPairMatchingReport;
