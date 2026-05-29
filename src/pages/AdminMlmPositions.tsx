import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Crown, Plus, Trash2, Save, FileDown, FileSpreadsheet, Search } from "lucide-react";
import { exportToExcel, exportToPDF } from "@/lib/exportUtils";

type Position = {
  id: string;
  name: string;
  pair_count: number;
  required_self_pv: number;
  required_team_pv: number;
  reward: number;
  reward_description: string | null;
  is_top_position: boolean;
  active: boolean;
  sort_order: number;
};

const empty: Omit<Position, "id"> = {
  name: "", pair_count: 0, required_self_pv: 0, required_team_pv: 0,
  reward: 0, reward_description: "", is_top_position: false, active: true, sort_order: 0,
};

const AdminMlmPositions = () => {
  const [rows, setRows] = useState<Position[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Position | null>(null);
  const [query, setQuery] = useState("");
  const { toast } = useToast();

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("mlm_positions").select("*").order("sort_order").order("pair_count");
    setRows((data || []) as Position[]);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!editing) return;
    if (!editing.name.trim()) return toast({ title: "Name required", variant: "destructive" });
    const payload: any = { ...editing };
    delete payload.id;
    if (editing.is_top_position) {
      await supabase.from("mlm_positions").update({ is_top_position: false }).neq("id", editing.id || "00000000-0000-0000-0000-000000000000");
    }
    const { error } = editing.id
      ? await supabase.from("mlm_positions").update(payload).eq("id", editing.id)
      : await supabase.from("mlm_positions").insert(payload);
    if (error) return toast({ title: error.message, variant: "destructive" });
    toast({ title: "Position saved" });
    setEditing(null); load();
  };

  const remove = async (id: string) => {
    if (!confirm("Delete position?")) return;
    await supabase.from("mlm_positions").delete().eq("id", id);
    load();
  };

  const filtered = rows.filter((r) => r.name.toLowerCase().includes(query.toLowerCase()));
  const exportRows = filtered.map((r) => ({
    Name: r.name, "Pair Count": r.pair_count, "Self PV": r.required_self_pv,
    "Team PV": r.required_team_pv, Reward: r.reward, Top: r.is_top_position ? "Yes" : "No", Active: r.active ? "Yes" : "No",
  }));

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <Crown className="w-6 h-6" /> Position Management
          </h1>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => exportToExcel(exportRows, "positions")}><FileSpreadsheet className="w-4 h-4 mr-1" /> Excel</Button>
            <Button variant="outline" size="sm" onClick={() => exportToPDF("Positions", Object.keys(exportRows[0] || {}), exportRows.map((r) => Object.values(r) as any), "positions")}><FileDown className="w-4 h-4 mr-1" /> PDF</Button>
            <Button onClick={() => setEditing({ id: "", ...empty })} className="rounded-full"><Plus className="w-4 h-4 mr-1" /> Add Position</Button>
          </div>
        </div>

        <div className="relative max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>

        {editing && (
          <Card>
            <CardContent className="p-6 space-y-4">
              <h2 className="font-bold">{editing.id ? "Edit" : "New"} Position</h2>
              <div className="grid sm:grid-cols-3 gap-4">
                <div><Label>Name *</Label><Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>
                <div><Label>Pair Count</Label><Input type="number" value={editing.pair_count} onChange={(e) => setEditing({ ...editing, pair_count: Number(e.target.value) })} /></div>
                <div><Label>Reward (₹)</Label><Input type="number" value={editing.reward} onChange={(e) => setEditing({ ...editing, reward: Number(e.target.value) })} /></div>
                <div><Label>Required Self PV</Label><Input type="number" value={editing.required_self_pv} onChange={(e) => setEditing({ ...editing, required_self_pv: Number(e.target.value) })} /></div>
                <div><Label>Required Team PV</Label><Input type="number" value={editing.required_team_pv} onChange={(e) => setEditing({ ...editing, required_team_pv: Number(e.target.value) })} /></div>
                <div><Label>Sort Order</Label><Input type="number" value={editing.sort_order} onChange={(e) => setEditing({ ...editing, sort_order: Number(e.target.value) })} /></div>
                <div className="sm:col-span-3"><Label>Reward Description</Label><Input value={editing.reward_description || ""} onChange={(e) => setEditing({ ...editing, reward_description: e.target.value })} /></div>
                <div className="flex items-end gap-2"><Switch checked={editing.is_top_position} onCheckedChange={(v) => setEditing({ ...editing, is_top_position: v })} /><Label>Top Position</Label></div>
                <div className="flex items-end gap-2"><Switch checked={editing.active} onCheckedChange={(v) => setEditing({ ...editing, active: v })} /><Label>Active</Label></div>
              </div>
              <div className="flex gap-2"><Button onClick={save}><Save className="w-4 h-4 mr-1" /> Save</Button><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button></div>
            </CardContent>
          </Card>
        )}

        {loading ? <p className="text-center py-8 text-muted-foreground">Loading…</p> : (
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40">
                  <tr>
                    <th className="text-left p-3">Name</th><th className="text-left p-3">Pairs</th><th className="text-left p-3">Self PV</th>
                    <th className="text-left p-3">Team PV</th><th className="text-left p-3">Reward</th><th className="text-left p-3">Top</th>
                    <th className="text-left p-3">Active</th><th className="text-right p-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr key={r.id} className="border-t border-border">
                      <td className="p-3 font-medium">{r.name}</td><td className="p-3">{r.pair_count}</td>
                      <td className="p-3">{r.required_self_pv}</td><td className="p-3">{r.required_team_pv}</td>
                      <td className="p-3">₹{r.reward}</td><td className="p-3">{r.is_top_position ? "👑" : "—"}</td>
                      <td className="p-3"><Switch checked={r.active} onCheckedChange={async () => { await supabase.from("mlm_positions").update({ active: !r.active }).eq("id", r.id); load(); }} /></td>
                      <td className="p-3 text-right space-x-2">
                        <Button size="sm" variant="outline" onClick={() => setEditing({ ...r })}>Edit</Button>
                        <Button size="sm" variant="ghost" onClick={() => remove(r.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                      </td>
                    </tr>
                  ))}
                  {!filtered.length && <tr><td colSpan={8} className="text-center py-8 text-muted-foreground">No positions</td></tr>}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}
      </div>
    </AdminLayout>
  );
};
export default AdminMlmPositions;
