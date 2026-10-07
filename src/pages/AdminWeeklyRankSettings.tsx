import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import PageHeader from "@/components/admin/ui/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Save } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

type Row = { id?: string; level: number; name: string; min_pairs: number; max_pairs: number | null; active: boolean };

const AdminWeeklyRankSettings = () => {
  const { toast } = useToast();
  const [rows, setRows] = useState<Row[]>([]);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const { data } = await supabase.from("weekly_rank_levels" as any).select("*").order("level");
    setRows((data as any) ?? []);
  };
  useEffect(() => { load(); }, []);

  const set = (i: number, k: keyof Row, v: any) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  const validate = () => {
    const act = rows.filter((r) => r.active).sort((a, b) => a.min_pairs - b.min_pairs);
    for (const r of rows) {
      if (!r.name.trim() || r.min_pairs < 1) return `Level ${r.level}: name and minimum (≥1) are required`;
      if (r.max_pairs != null && r.max_pairs < r.min_pairs) return `Level ${r.level}: maximum is below minimum`;
    }
    for (let i = 1; i < act.length; i++) {
      const p = act[i - 1];
      if (p.max_pairs == null || p.max_pairs >= act[i].min_pairs) return `"${p.name}" overlaps "${act[i].name}"`;
    }
    return null;
  };

  const save = async () => {
    const err = validate();
    if (err) return toast({ title: "Cannot save", description: err, variant: "destructive" });
    setSaving(true);
    // Deactivate first so the overlap check doesn't fire on intermediate states
    const ids = rows.filter((r) => r.id).map((r) => r.id!);
    if (ids.length) await supabase.from("weekly_rank_levels" as any).update({ active: false }).in("id", ids);
    for (const r of rows) {
      const payload = { level: r.level, name: r.name.trim(), min_pairs: r.min_pairs, max_pairs: r.max_pairs, active: r.active };
      const q = r.id
        ? supabase.from("weekly_rank_levels" as any).update(payload).eq("id", r.id)
        : supabase.from("weekly_rank_levels" as any).insert(payload);
      const { error } = await q;
      if (error) { setSaving(false); toast({ title: "Save failed", description: error.message, variant: "destructive" }); return load(); }
    }
    await supabase.rpc("compute_weekly_ranks" as any, {});
    setSaving(false);
    toast({ title: "Positions saved", description: "This week's positions were recalculated." });
    load();
  };

  const num = (v: string) => (v === "" ? null : Math.max(0, parseInt(v, 10) || 0));

  return (
    <AdminLayout>
      <PageHeader title="Position / Rank Settings" description="Weekly positions are assigned automatically from each member's matched pairs in the week (Mon–Sun). Leave Maximum empty for no upper limit." />
      <Card><CardContent className="p-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-muted-foreground"><th className="p-2">Level</th><th>Position Name</th><th>Minimum Weekly Pairs</th><th>Maximum Weekly Pairs</th><th>Status</th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id ?? i} className="border-t border-border">
                <td className="p-2 w-20"><Input type="number" value={r.level} onChange={(e) => set(i, "level", num(e.target.value) ?? 0)} /></td>
                <td className="p-2"><Input value={r.name} onChange={(e) => set(i, "name", e.target.value)} /></td>
                <td className="p-2 w-32"><Input type="number" value={r.min_pairs} onChange={(e) => set(i, "min_pairs", num(e.target.value) ?? 0)} /></td>
                <td className="p-2 w-32"><Input type="number" placeholder="No limit" value={r.max_pairs ?? ""} onChange={(e) => set(i, "max_pairs", num(e.target.value))} /></td>
                <td className="p-2"><Switch checked={r.active} onCheckedChange={(v) => set(i, "active", v)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex gap-2 mt-4">
          <Button variant="outline" onClick={() => setRows((r) => [...r, { level: (r.at(-1)?.level ?? 0) + 1, name: "", min_pairs: (r.at(-1)?.max_pairs ?? 0) + 1, max_pairs: null, active: true }])}><Plus className="w-4 h-4 mr-1" /> Add Position</Button>
          <Button onClick={save} disabled={saving}><Save className="w-4 h-4 mr-1" /> {saving ? "Saving…" : "Save Changes"}</Button>
        </div>
      </CardContent></Card>
    </AdminLayout>
  );
};
export default AdminWeeklyRankSettings;
