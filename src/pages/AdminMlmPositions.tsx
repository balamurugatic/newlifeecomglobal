import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import PageHeader from "@/components/admin/ui/PageHeader";
import DataTable, { Column } from "@/components/admin/ui/DataTable";
import { FormCard, FormGrid, Field, FormActions } from "@/components/admin/ui/FormRow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Edit2, Plus, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

type Position = {
  id: string;
  name: string;
  pair_count: number;
  active: boolean;
  sort_order: number;
};

const DEFAULT_RANKS: { level: number; name: string; pairs: number }[] = [
  { level: 1, name: "Associate Partner", pairs: 1 },
  { level: 2, name: "Growth Consultant", pairs: 5 },
  { level: 3, name: "Team Leader", pairs: 15 },
  { level: 4, name: "Business Organizer", pairs: 30 },
  { level: 5, name: "Development Guide", pairs: 60 },
  { level: 6, name: "Area Coordinator", pairs: 120 },
  { level: 7, name: "Senior Presenter", pairs: 250 },
  { level: 8, name: "Executive Trainer", pairs: 500 },
  { level: 9, name: "Entrepreneur", pairs: 1000 },
  { level: 10, name: "National Mentor", pairs: 2500 },
  { level: 11, name: "Global Mentor", pairs: 5000 },
  { level: 12, name: "Global Master", pairs: 10000 },
];

const emptyForm = { level: "", name: "", pairs: "", active: true };

const AdminMlmPositions = () => {
  const { toast } = useToast();
  const [rows, setRows] = useState<Position[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Position | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("mlm_positions")
      .select("id,name,pair_count,active,sort_order")
      .order("sort_order", { ascending: true })
      .order("pair_count", { ascending: true });
    setRows((data as any) ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const openNew = () => {
    setEditing(null);
    setForm({ level: String((rows[rows.length - 1]?.sort_order ?? 0) + 1), name: "", pairs: "", active: true });
    setOpen(true);
  };
  const openEdit = (p: Position) => {
    setEditing(p);
    setForm({
      level: String(p.sort_order || ""),
      name: p.name,
      pairs: String(p.pair_count ?? ""),
      active: p.active,
    });
    setOpen(true);
  };

  const save = async () => {
    if (!form.name.trim() || !form.pairs || !form.level) {
      return toast({ title: "Level, Position Name and Required Pairs are required", variant: "destructive" });
    }
    setSaving(true);
    const payload: any = {
      name: form.name.trim(),
      pair_count: Number(form.pairs),
      sort_order: Number(form.level),
      active: form.active,
      required_self_pv: 0,
      required_team_pv: 0,
      reward: 0,
      reward_description: null,
      is_top_position: false,
    };
    const { error } = editing
      ? await supabase.from("mlm_positions").update(payload).eq("id", editing.id)
      : await supabase.from("mlm_positions").insert(payload);
    setSaving(false);
    if (error) return toast({ title: "Save failed", description: error.message, variant: "destructive" });
    toast({ title: editing ? "Position updated" : "Position added" });
    setOpen(false);
    load();
  };

  const loadDefaults = async () => {
    if (!confirm("Replace current positions with the default 12-level rank structure?")) return;
    setSeeding(true);
    await supabase.from("mlm_positions").delete().gte("pair_count", 0);
    const payload = DEFAULT_RANKS.map((r) => ({
      name: r.name,
      pair_count: r.pairs,
      sort_order: r.level,
      active: true,
      required_self_pv: 0,
      required_team_pv: 0,
      reward: 0,
      reward_description: null,
      is_top_position: false,
    }));
    const { error } = await supabase.from("mlm_positions").insert(payload);
    setSeeding(false);
    if (error) return toast({ title: "Failed to load defaults", description: error.message, variant: "destructive" });
    toast({ title: "Default rank structure loaded" });
    load();
  };

  const toggleActive = async (p: Position) => {
    await supabase.from("mlm_positions").update({ active: !p.active }).eq("id", p.id);
    load();
  };

  const columns: Column<Position>[] = [
    {
      key: "sort_order",
      header: "Level",
      className: "w-24",
      render: (p) => (
        <span className="inline-flex items-center justify-center min-w-[36px] h-7 px-2 rounded-md bg-[#F0FDF4] text-[#15803D] text-xs font-semibold">
          L{p.sort_order || "—"}
        </span>
      ),
      exportValue: (p) => `L${p.sort_order}`,
    },
    { key: "name", header: "Position Name", render: (p) => <span className="font-medium text-[#111827]">{p.name}</span> },
    {
      key: "pair_count",
      header: "Required Matching Pairs",
      render: (p) => <span className="tabular-nums">{Number(p.pair_count).toLocaleString("en-IN")}</span>,
      exportValue: (p) => p.pair_count,
    },
    {
      key: "active",
      header: "Status",
      render: (p) =>
        p.active ? (
          <button onClick={() => toggleActive(p)} className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" /> Active
          </button>
        ) : (
          <button onClick={() => toggleActive(p)} className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#9CA3AF]" /> Inactive
          </button>
        ),
      exportValue: (p) => (p.active ? "Active" : "Inactive"),
    },
    {
      key: "actions",
      header: "Action",
      className: "text-right w-24",
      render: (p) => (
        <div className="flex items-center justify-end">
          <Button size="sm" variant="outline" onClick={() => openEdit(p)} className="h-8">
            <Edit2 className="w-3.5 h-3.5 mr-1" /> Edit
          </Button>
        </div>
      ),
    },
  ];

  return (
    <AdminLayout>
      <PageHeader
        title="Position Management"
        subtitle="Configure rank levels. Qualification is based only on matching pairs."
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={loadDefaults} disabled={seeding}>
              <RefreshCw className={`w-4 h-4 mr-1 ${seeding ? "animate-spin" : ""}`} /> Load Defaults
            </Button>
            <Button onClick={openNew} className="bg-[#16A34A] hover:bg-[#15803D] text-white">
              <Plus className="w-4 h-4 mr-1" /> Add Position
            </Button>
          </div>
        }
      />

      {/* Qualification rules card */}
      <div className="mb-4 bg-white border border-[#E5E7EB] rounded-lg p-4">
        <h3 className="text-sm font-semibold text-[#111827] mb-2">Qualification Rules</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm text-[#374151]">
          {["Active Package Required", "Left Leg Active", "Right Leg Active", "Required Matching Pairs Completed"].map((r) => (
            <div key={r} className="flex items-center gap-2">
              <span className="w-5 h-5 flex items-center justify-center rounded-full bg-[#F0FDF4] text-[#15803D] text-xs">✓</span>
              {r}
            </div>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-[#E5E7EB] rounded-lg p-10 text-center text-[#6B7280]">Loading…</div>
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          searchKeys={["name"]}
          searchPlaceholder="Search positions…"
          exportFilename="positions"
          rowKey={(p) => p.id}
          emptyMessage="No positions configured. Click 'Load Defaults' to set up the standard 12-level structure."
        />
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Position" : "Add Position"}</DialogTitle>
          </DialogHeader>
          <FormCard>
            <FormGrid>
              <Field label="Level" required>
                <Input className="h-11" type="number" min={1} value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })} placeholder="e.g. 1" />
              </Field>
              <Field label="Required Matching Pairs" required>
                <Input className="h-11" type="number" min={0} value={form.pairs} onChange={(e) => setForm({ ...form, pairs: e.target.value })} placeholder="e.g. 15" />
              </Field>
              <Field label="Position Name" required className="md:col-span-2">
                <Input className="h-11" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Team Leader" />
              </Field>
              <Field label="Status" className="md:col-span-2">
                <div className="flex items-center gap-3 h-11">
                  <Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} />
                  <span className="text-sm text-[#6B7280]">{form.active ? "Active" : "Inactive"}</span>
                </div>
              </Field>
            </FormGrid>
            <FormActions>
              <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
              <Button onClick={save} disabled={saving} className="bg-[#16A34A] hover:bg-[#15803D] text-white h-11 px-6">
                {saving ? "Saving…" : "Save"}
              </Button>
            </FormActions>
          </FormCard>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default AdminMlmPositions;
