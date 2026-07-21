import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Sliders, Plus, Trash2, Save, FileDown, FileSpreadsheet } from "lucide-react";
import { exportToExcel, exportToPDF } from "@/lib/exportUtils";

type Slab = { id: string; matching_pv: number; pair_income: number; active: boolean; sort_order: number };
const empty: Omit<Slab, "id"> = { matching_pv: 0, pair_income: 0, active: true, sort_order: 0 };

const AdminMlmSlabs = () => {
  const [rows, setRows] = useState<Slab[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Slab | null>(null);
  const { toast } = useToast();

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("mlm_pair_matching_slabs").select("*").order("matching_pv");
    setRows((data || []) as Slab[]); setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!editing) return;
    if (editing.matching_pv <= 0 || editing.pair_income < 0) return toast({ title: "Invalid values", variant: "destructive" });
    const payload: any = { ...editing }; delete payload.id;
    const { error } = editing.id
      ? await supabase.from("mlm_pair_matching_slabs").update(payload).eq("id", editing.id)
      : await supabase.from("mlm_pair_matching_slabs").insert(payload);
    if (error) return toast({ title: error.message, variant: "destructive" });
    toast({ title: "Slab saved" }); setEditing(null); load();
  };

  const remove = async (id: string) => {
    if (!confirm("Delete slab?")) return;
    await supabase.from("mlm_pair_matching_slabs").delete().eq("id", id); load();
  };

  const loadDefaults = async () => {
    if (!confirm("Insert default slabs? (30 PV=₹300, 50 PV=₹500, 70 PV=₹700, 100 PV=₹1000). Existing slabs are kept.")) return;
    const defaults = [
      { matching_pv: 30, pair_income: 300, active: true, sort_order: 1 },
      { matching_pv: 50, pair_income: 500, active: true, sort_order: 2 },
      { matching_pv: 70, pair_income: 700, active: true, sort_order: 3 },
      { matching_pv: 100, pair_income: 1000, active: true, sort_order: 4 },
    ];
    const existing = new Set(rows.map((r) => r.matching_pv));
    const toInsert = defaults.filter((d) => !existing.has(d.matching_pv));
    if (!toInsert.length) return toast({ title: "All defaults already exist" });
    const { error } = await supabase.from("mlm_pair_matching_slabs").insert(toInsert);
    if (error) return toast({ title: error.message, variant: "destructive" });
    toast({ title: `Added ${toInsert.length} default slabs` });
    load();
  };

  const exportRows = rows.map((r) => ({ "Matching PV": r.matching_pv, "Pair Income": r.pair_income, Active: r.active ? "Yes" : "No" }));

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="font-display text-2xl font-bold flex items-center gap-2"><Sliders className="w-6 h-6" /> Pair Matching Slabs</h1>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={loadDefaults}>Load Defaults</Button>
            <Button variant="outline" size="sm" onClick={() => exportToExcel(exportRows, "matching_slabs")}><FileSpreadsheet className="w-4 h-4 mr-1" /> Excel</Button>
            <Button variant="outline" size="sm" onClick={() => exportToPDF("Pair Matching Slabs", ["Matching PV", "Pair Income", "Active"], exportRows.map((r) => Object.values(r) as any), "matching_slabs")}><FileDown className="w-4 h-4 mr-1" /> PDF</Button>
            <Button onClick={() => setEditing({ id: "", ...empty })} className="rounded-full"><Plus className="w-4 h-4 mr-1" /> Add Slab</Button>
          </div>
        </div>

        <p className="text-sm text-muted-foreground">Each slab maps a member's <strong>Package PV</strong> to the commission paid per matched pair. The engine looks up the slab for the new member's package PV (30, 50, 70, 100) and credits that amount per new pair.</p>

        {editing && (
          <Card><CardContent className="p-6 space-y-4">
            <h2 className="font-bold">{editing.id ? "Edit" : "New"} Slab</h2>
            <div className="grid sm:grid-cols-3 gap-4">
              <div><Label>Package PV *</Label><Input type="number" value={editing.matching_pv} onChange={(e) => setEditing({ ...editing, matching_pv: Number(e.target.value) })} /></div>
              <div><Label>Pair Income (₹) *</Label><Input type="number" value={editing.pair_income} onChange={(e) => setEditing({ ...editing, pair_income: Number(e.target.value) })} /></div>
              <div className="flex items-end gap-2"><Switch checked={editing.active} onCheckedChange={(v) => setEditing({ ...editing, active: v })} /><Label>Active</Label></div>
            </div>
            <div className="flex gap-2"><Button onClick={save}><Save className="w-4 h-4 mr-1" /> Save</Button><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button></div>
          </CardContent></Card>
        )}

        {loading ? <p className="text-center py-8 text-muted-foreground">Loading…</p> : (
          <Card><CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40"><tr>
                <th className="text-left p-3">Matching PV</th><th className="text-left p-3">Pair Income</th>
                <th className="text-left p-3">Active</th><th className="text-right p-3">Actions</th>
              </tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-border">
                    <td className="p-3 font-medium">{r.matching_pv} PV</td><td className="p-3">₹{r.pair_income}</td>
                    <td className="p-3"><Switch checked={r.active} onCheckedChange={async () => { await supabase.from("mlm_pair_matching_slabs").update({ active: !r.active }).eq("id", r.id); load(); }} /></td>
                    <td className="p-3 text-right space-x-2">
                      <Button size="sm" variant="outline" onClick={() => setEditing({ ...r })}>Edit</Button>
                      <Button size="sm" variant="ghost" onClick={() => remove(r.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                    </td>
                  </tr>
                ))}
                {!rows.length && <tr><td colSpan={4} className="text-center py-8 text-muted-foreground">No slabs configured</td></tr>}
              </tbody>
            </table>
          </CardContent></Card>
        )}
      </div>
    </AdminLayout>
  );
};
export default AdminMlmSlabs;
