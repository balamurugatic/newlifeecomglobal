import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { FileDown, FileSpreadsheet, RefreshCw, Search } from "lucide-react";
import { exportToExcel, exportToPDF } from "@/lib/exportUtils";

type Row = {
  id: string; created_at: string;
  user_id: string; source_user_id: string | null;
  package: string | null; pv_added: number; side: string;
  left_before: number; right_before: number;
  left_after: number; right_after: number;
  matched_pv: number; pairs: number;
  cf_left_after: number; cf_right_after: number;
  event_type: string; note: string | null;
};

const AdminBinaryPVReport = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [members, setMembers] = useState<Record<string, { name: string; code: string; sponsor: string | null; pkg: string | null }>>({});
  const [q, setQ] = useState("");
  const [pkg, setPkg] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    let query = supabase.from("binary_pv_history" as any).select("*").order("created_at", { ascending: false }).limit(1000);
    if (from) query = query.gte("created_at", from);
    if (to) query = query.lte("created_at", to + "T23:59:59");
    if (pkg) query = query.eq("package", pkg);
    const { data } = await query;
    const list = ((data as unknown) as Row[]) || [];
    setRows(list);
    const ids = Array.from(new Set(list.flatMap(r => [r.user_id, r.source_user_id].filter(Boolean))));
    if (ids.length) {
      const { data: ms } = await supabase
        .from("mlm_members")
        .select("user_id,member_code,sponsor_id,join_package,profiles(full_name)" as any)
        .in("user_id", ids as string[]);
      const map: any = {};
      (ms || []).forEach((m: any) => {
        map[m.user_id] = { name: m.profiles?.full_name || "Member", code: m.member_code, sponsor: m.sponsor_id, pkg: m.join_package };
      });
      setMembers(map);
    }
    setLoading(false);
  };
  useEffect(() => { load(); }, [from, to, pkg]);

  const filtered = useMemo(() => rows.filter(r => {
    if (!q) return true;
    const s = q.toLowerCase();
    const m = members[r.user_id];
    const src = r.source_user_id ? members[r.source_user_id] : null;
    return (
      m?.name?.toLowerCase().includes(s) ||
      m?.code?.toLowerCase().includes(s) ||
      src?.name?.toLowerCase().includes(s) ||
      src?.code?.toLowerCase().includes(s)
    );
  }), [rows, q, members]);

  const exportRows = filtered.map(r => ({
    Date: new Date(r.created_at).toLocaleString("en-IN"),
    "User ID": members[r.user_id]?.code || r.user_id,
    "User Name": members[r.user_id]?.name || "",
    Sponsor: members[r.user_id]?.sponsor ? members[members[r.user_id]!.sponsor!]?.code || "" : "",
    "Source User": r.source_user_id ? members[r.source_user_id]?.code || "" : "",
    Package: r.package || "",
    "PV Added": r.pv_added,
    Side: r.side,
    "Left Before": r.left_before,
    "Right Before": r.right_before,
    "Left After": r.left_after,
    "Right After": r.right_after,
    "Matched PV": r.matched_pv,
    Pairs: r.pairs,
    "CF Left": r.cf_left_after,
    "CF Right": r.cf_right_after,
    Event: r.event_type,
  }));

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="font-display text-2xl font-bold">Binary PV Report</h1>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={load}><RefreshCw className="w-4 h-4 mr-1" /> Refresh</Button>
            <Button variant="outline" size="sm" onClick={() => exportToExcel(exportRows, "binary_pv_report")}>
              <FileSpreadsheet className="w-4 h-4 mr-1" /> Excel
            </Button>
            <Button variant="outline" size="sm" onClick={() => exportToPDF(
              "Binary PV Report",
              Object.keys(exportRows[0] || { Date: "" }),
              exportRows.map(r => Object.values(r) as any),
              "binary_pv_report"
            )}><FileDown className="w-4 h-4 mr-1" /> PDF</Button>
          </div>
        </div>

        <Card><CardContent className="p-4 grid sm:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
            <Input className="pl-9" placeholder="User ID / Name / Sponsor…" value={q} onChange={e => setQ(e.target.value)} />
          </div>
          <Input type="date" value={from} onChange={e => setFrom(e.target.value)} placeholder="From" />
          <Input type="date" value={to} onChange={e => setTo(e.target.value)} placeholder="To" />
          <Input placeholder="Package (e.g. 4999)" value={pkg} onChange={e => setPkg(e.target.value)} />
        </CardContent></Card>

        <Card><CardContent className="p-0 overflow-x-auto">
          {loading ? <p className="text-center py-8 text-muted-foreground">Loading…</p> : (
            <table className="w-full text-xs">
              <thead className="bg-muted/40">
                <tr>
                  <th className="text-left p-2">Date</th>
                  <th className="text-left p-2">User</th>
                  <th className="text-left p-2">Source</th>
                  <th className="text-left p-2">Pkg</th>
                  <th className="text-right p-2">PV</th>
                  <th className="text-left p-2">Side</th>
                  <th className="text-right p-2">L→</th>
                  <th className="text-right p-2">R→</th>
                  <th className="text-right p-2">Match</th>
                  <th className="text-right p-2">Pairs</th>
                  <th className="text-right p-2">CF L</th>
                  <th className="text-right p-2">CF R</th>
                  <th className="text-left p-2">Event</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(r => (
                  <tr key={r.id} className="border-t border-border hover:bg-muted/20">
                    <td className="p-2 whitespace-nowrap">{new Date(r.created_at).toLocaleString("en-IN")}</td>
                    <td className="p-2 font-mono">{members[r.user_id]?.code || "—"}</td>
                    <td className="p-2 font-mono">{r.source_user_id ? members[r.source_user_id]?.code : "—"}</td>
                    <td className="p-2">{r.package || "—"}</td>
                    <td className="p-2 text-right">{r.pv_added}</td>
                    <td className="p-2 capitalize">{r.side}</td>
                    <td className="p-2 text-right">{r.left_before}→{r.left_after}</td>
                    <td className="p-2 text-right">{r.right_before}→{r.right_after}</td>
                    <td className="p-2 text-right font-bold text-emerald-600">{r.matched_pv}</td>
                    <td className="p-2 text-right font-bold">{r.pairs}</td>
                    <td className="p-2 text-right text-amber-600">{r.cf_left_after}</td>
                    <td className="p-2 text-right text-amber-600">{r.cf_right_after}</td>
                    <td className="p-2">{r.event_type}</td>
                  </tr>
                ))}
                {!filtered.length && <tr><td colSpan={13} className="text-center py-8 text-muted-foreground">No data</td></tr>}
              </tbody>
            </table>
          )}
        </CardContent></Card>
      </div>
    </AdminLayout>
  );
};
export default AdminBinaryPVReport;
