import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import PageHeader from "@/components/admin/ui/PageHeader";
import DataTable, { Column } from "@/components/admin/ui/DataTable";
import { FormCard, FormGrid, Field, FormActions } from "@/components/admin/ui/FormRow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Edit2, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

type Product = {
  id: string;
  name: string;
  mrp: number;
  distributor_price: number | null;
  pv: number | null;
  active: boolean | null;
  description?: string | null;
};

const emptyForm = { name: "", mrp: "", distributor_price: "", pv: "", active: true, description: "" };

const AdminProducts = () => {
  const { toast } = useToast();
  const [rows, setRows] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("products")
      .select("id,name,mrp,distributor_price,pv,active,description")
      .order("created_at", { ascending: false });
    setRows((data as any) ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const openNew = () => {
    setEditing(null);
    setForm({ ...emptyForm });
    setOpen(true);
  };
  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name,
      mrp: String(p.mrp ?? ""),
      distributor_price: String(p.distributor_price ?? ""),
      pv: String(p.pv ?? ""),
      active: p.active ?? true,
      description: p.description ?? "",
    });
    setOpen(true);
  };

  const save = async () => {
    if (!form.name.trim() || !form.mrp) {
      toast({ title: "Name and MRP are required", variant: "destructive" });
      return;
    }
    setSaving(true);
    const payload: any = {
      name: form.name.trim(),
      mrp: Number(form.mrp),
      distributor_price: Number(form.distributor_price) || 0,
      price: Number(form.distributor_price) || Number(form.mrp),
      pv: Number(form.pv) || 0,
      active: form.active,
      description: form.description || null,
    };
    const { error } = editing
      ? await supabase.from("products").update(payload).eq("id", editing.id)
      : await supabase.from("products").insert(payload);
    setSaving(false);
    if (error) return toast({ title: "Save failed", description: error.message, variant: "destructive" });
    toast({ title: editing ? "Product updated" : "Product created" });
    setOpen(false);
    load();
  };

  const remove = async (p: Product) => {
    if (!confirm(`Delete "${p.name}"?`)) return;
    const { error } = await supabase.from("products").delete().eq("id", p.id);
    if (error) return toast({ title: "Delete failed", description: error.message, variant: "destructive" });
    toast({ title: "Product deleted" });
    load();
  };

  const columns: Column<Product>[] = [
    { key: "name", header: "Product Name", render: (p) => <span className="font-medium">{p.name}</span> },
    { key: "mrp", header: "MRP", render: (p) => `₹${Number(p.mrp || 0).toLocaleString("en-IN")}`, exportValue: (p) => p.mrp },
    { key: "distributor_price", header: "DP Price", render: (p) => `₹${Number(p.distributor_price || 0).toLocaleString("en-IN")}`, exportValue: (p) => p.distributor_price ?? 0 },
    { key: "pv", header: "PV", render: (p) => <span className="font-medium">{p.pv ?? 0}</span> },
    {
      key: "active",
      header: "Status",
      render: (p) =>
        p.active ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-[#F0FDF4] text-[#15803D]">Active</span>
        ) : (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-[#F3F4F6] text-[#6B7280]">Inactive</span>
        ),
      exportValue: (p) => (p.active ? "Active" : "Inactive"),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right w-32",
      render: (p) => (
        <div className="flex items-center justify-end gap-1">
          <Button size="icon" variant="ghost" onClick={() => openEdit(p)} aria-label="Edit">
            <Edit2 className="w-4 h-4" />
          </Button>
          <Button size="icon" variant="ghost" onClick={() => remove(p)} aria-label="Delete">
            <Trash2 className="w-4 h-4 text-red-600" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <AdminLayout>
      <PageHeader
        title="Products"
        subtitle="Manage your product catalogue, pricing, and PV."
        actions={
          <Button onClick={openNew} className="bg-[#16A34A] hover:bg-[#15803D] text-white">
            <Plus className="w-4 h-4 mr-1" /> Add Product
          </Button>
        }
      />

      {loading ? (
        <div className="bg-white border border-[#E5E7EB] rounded-lg p-10 text-center text-[#6B7280]">Loading…</div>
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          searchKeys={["name"]}
          searchPlaceholder="Search products…"
          exportFilename="products"
          rowKey={(p) => p.id}
        />
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Product" : "Add Product"}</DialogTitle>
          </DialogHeader>
          <FormCard>
            <FormGrid>
              <Field label="Product Name" required className="md:col-span-2">
                <Input className="h-11" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </Field>
              <Field label="MRP (₹)" required>
                <Input className="h-11" type="number" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} />
              </Field>
              <Field label="DP Price (₹)">
                <Input className="h-11" type="number" value={form.distributor_price} onChange={(e) => setForm({ ...form, distributor_price: e.target.value })} />
              </Field>
              <Field label="PV">
                <Input className="h-11" type="number" value={form.pv} onChange={(e) => setForm({ ...form, pv: e.target.value })} />
              </Field>
              <Field label="Status">
                <div className="flex items-center gap-3 h-11">
                  <Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} />
                  <span className="text-sm text-[#6B7280]">{form.active ? "Active" : "Inactive"}</span>
                </div>
              </Field>
              <Field label="Description" className="md:col-span-2">
                <Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </Field>
            </FormGrid>
            <FormActions>
              <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
              <Button onClick={save} disabled={saving} className="bg-[#16A34A] hover:bg-[#15803D] text-white h-11 px-6">
                {saving ? "Saving…" : "Save Product"}
              </Button>
            </FormActions>
          </FormCard>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default AdminProducts;
