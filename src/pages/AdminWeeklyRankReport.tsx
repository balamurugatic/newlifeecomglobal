import { useEffect, useMemo, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import PageHeader from "@/components/admin/ui/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Download, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

const mondayOf = (dt = new Date()) => { const d = new Date(dt); const g = (d.getDay() + 6) % 7; d.setDate(d.getDate() - g); return d.toISOString().slice(0, 10); };
const csvCell = (v: any) => { let s = String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };

const AdminWeeklyRankReport = () => {
  const { toast } = useToast();
  const [week, setWeek] = useState(mondayOf());
  const [rows, setRows] = useState<any[]>([]);
  const [levels, setLevels] = useState<any[]>([]);
  const [q, setQ] = useState(""); const [pos, setPos] = useState("");
  const [busy, setBusy] = useState(false);
  const [ov, setOv] = useState<any | null>(null); const [ovLevel, setOvLevel] = useState(""); const [ovReason, setOvReason] = useState("");

  const load = async () => {
    const { data: r } = await supabase.from("weekly_rank_results" as any).select("*").eq("week_start", week).order("weekly_pairs", { ascending: false });
    const list = (r as any[]) ?? [];
    const ids = list.map((x) => x.user_id);
    const [{ data: p }, { data: m }, { data: l }] = await Promise.all([
      ids.length ? supabase.from("profiles").select("user_id,full_name").in("user_id", ids) : Promise.resolve({ data: [] as any[] }),
      ids.length ? supabase.from("mlm_members").select("user_id,member_code").in("user_id", ids) : Promise.resolve({ data: [] as any[] }),
      supabase.from("weekly_rank_levels" as any).select("level,name").eq("active", true).order("level"),
    ]);
    const pn = new Map((p ?? []).map((x: any) => [x.user_id, x.full_name]));
    const mc = new Map((m ?? []).map((x: any) => [x.user_id, x.member_code]));
    setRows(list.map((x) => ({ ...x, name: pn.get(x.user_id) ?? "—", code: mc.get(x.user_id) ?? "—" })));
    setLevels((l as any) ?? []);
  };
  useEffect(() => { load(); }, [week]);

  const recalc = async () => {
    setBusy(true);
    const { error } = await supabase.rpc("compute_weekly_ranks" as any, { _week_start: week });
    setBusy(false);
    if (error) toast({ title: "Failed", description: error.message, variant: "destructive" }); else load();
  };

  const filtered = useMemo(() => rows.filter((r) => {
    const s = q.toLowerCase();
    const rank = r.override_rank ?? r.auto_rank ?? "";
    return (!s || r.code.toLowerCase().includes(s) || r.name.toLowerCase().includes(s)) && (!pos || rank === pos);
  }), [rows, q, pos]);

  const exportCsv = () => {
    const head = ["User ID", "User Name", "Weekly Pairs", "Current Position", "Mode", "Previous Position", "Upgrade Status", "Week", "Achievement Date"];
    const lines = filtered.map((r) => [r.code, r.name, r.weekly_pairs, r.override_rank ?? r.auto_rank ?? "", r.override_rank ? "Manual" : "Automatic", r.previous_rank ?? "", r.upgraded ? "Upgraded" : "Same", `${r.week_start} to ${r.week_end}`, r.achieved_at ? new Date(r.achieved_at).toLocaleString("en-IN") : ""].map(csvCell).join(","));
    const blob = new Blob([[head.map(csvCell).join(","), ...lines].join("\n")], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `weekly-positions-${week}.csv`; a.click();
  };

  const saveOverride = async () => {
    const { error } = await supabase.rpc("admin_set_rank_override" as any, { _user_id: ov.user_id, _week_start: week, _level: ovLevel ? Number(ovLevel) : null, _reason: ovReason || null });
    if (error) return toast({ title: "Failed", description: error.message, variant: "destructive" });
    toast({ title: ovLevel ? "Manual position set" : "Override removed" }); setOv(null); load();
  };

  return (
    <AdminLayout>
      <PageHeader title="Weekly Position Report" description="Positions are calculated automatically every hour from matched pairs (Mon–Sun weeks) and finalised each Monday." />
      <Card><CardContent className="p-4 space-y-3">
        <div className="flex flex-wrap gap-2 items-center">
          <Input type="date" className="w-44" value={week} onChange={(e) => e.target.value && setWeek(mondayOf(new Date(e.target.value)))} />
          <select className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={pos} onChange={(e) => setPos(e.target.value)}>
            <option value="">All positions</option>{levels.map((l) => <option key={l.level}>{l.name}</option>)}
          </select>
          <Input className="w-56" placeholder="User ID or name" value={q} onChange={(e) => setQ(e.target.value)} />
          <Button variant="outline" onClick={recalc} disabled={busy}><RefreshCw className="w-4 h-4 mr-1" /> Recalculate</Button>
          <Button variant="outline" onClick={exportCsv}><Download className="w-4 h-4 mr-1" /> Export CSV</Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-muted-foreground"><th className="p-2">User ID</th><th>User Name</th><th>Weekly Pairs</th><th>Current Position</th><th>Previous Position</th><th>Upgrade</th><th>Week</th><th>Achievement Date</th><th></th></tr></thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-t border-border">
                  <td className="p-2 font-mono">{r.code}</td><td>{r.name}</td><td>{r.weekly_pairs}</td>
                  <td>{r.override_rank ?? r.auto_rank ?? "—"} {r.override_rank ? <Badge variant="secondary">Manual Override Active</Badge> : <Badge variant="outline">Auto</Badge>}</td>
                  <td>{r.previous_rank ?? "—"}</td><td>{r.upgraded ? <Badge>Upgraded</Badge> : "—"}</td>
                  <td>{r.week_start} – {r.week_end}</td><td>{r.achieved_at ? new Date(r.achieved_at).toLocaleDateString("en-IN") : "—"}</td>
                  <td><Button size="sm" variant="ghost" onClick={() => { setOv(r); setOvLevel(r.override_level?.toString() ?? ""); setOvReason(""); }}>Override</Button></td>
                </tr>
              ))}
              {!filtered.length && <tr><td colSpan={9} className="p-6 text-center text-muted-foreground">No positions for this week yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </CardContent></Card>

      <Dialog open={!!ov} onOpenChange={(o) => !o && setOv(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Manual Override – {ov?.name} ({ov?.code})</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Automatic position: {ov?.auto_rank ?? "None"}</p>
          <select className="h-10 rounded-md border border-input bg-background px-3 text-sm w-full" value={ovLevel} onChange={(e) => setOvLevel(e.target.value)}>
            <option value="">— Use automatic position —</option>{levels.map((l) => <option key={l.level} value={l.level}>{l.name}</option>)}
          </select>
          <Input placeholder="Reason (recorded in audit)" value={ovReason} onChange={(e) => setOvReason(e.target.value)} />
          <Button onClick={saveOverride}>Save</Button>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};
export default AdminWeeklyRankReport;
