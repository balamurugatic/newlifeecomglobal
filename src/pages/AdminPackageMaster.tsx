import { useEffect, useMemo, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import PageHeader from "@/components/admin/ui/PageHeader";
import DataTable, { Column } from "@/components/admin/ui/DataTable";
import { FormCard, FormGrid, Field, FormActions } from "@/components/admin/ui/FormRow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Edit2, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

const CATEGORIES = [
  { value: "health_care", label: "Health Care Combo" },
  { value: "personal_care", label: "Personal Care Combo" },
  { value: "garments", label: "Garments Combo" },
  { value: "grocery", label: "Grocery Combo" },
  { value: "wellness", label: "Wellness Combo" },
  { value: "beauty", label: "Beauty Combo" },
  { value: "other", label: "Other" },
];
const catLabel = (v: string) => CATEGORIES.find((c) => c.value === v)?.label ?? v;

type Pkg = {
  id: string;
  name: string;
  category: string;
  image_url: string | null;
  description: string | null;
  total_pv: number;
  total_mrp: number;
  total_dp: number;
  gst_percent: number;
  gst_amount: number;
  invoice_amount: number;
  active: boolean;
  sort_order: number;
};

type Item = {
  id?: string;
  product_id: string | null;
  product_name: string;
  hsn_code: string | null;
  quantity: number;
  unit_mrp: number;
  unit_dp: number;
  unit_pv: number;
  gst_percent: number;
  gst_amount?: number;
  line_total?: number;
  sort_order: number;
};

type Product = {
  id: string;
  name: string;
  hsn_code: string | null;
  mrp: number;
  distributor_price: number;
  pv: number;
  gst_percent: number;
};

const emptyPkg: Omit<Pkg, "id" | "total_pv" | "total_mrp" | "total_dp" | "gst_amount" | "invoice_amount"> = {
  name: "",
  category: "other",
  image_url: "",
  description: "",
  gst_percent: 18,
  active: true,
  sort_order: 0,
};

const money = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const AdminPackageMaster = () => {
  const { toast } = useToast();
  const [rows, setRows] = useState<Pkg[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Pkg | null>(null);
  const [form, setForm] = useState({ ...emptyPkg });
  const [items, setItems] = useState<Item[]>([]);

  const load = async () => {
    setLoading(true);
    const [{ data: pkgs }, { data: prods }] = await Promise.all([
      supabase.from("packages" as any).select("*").order("total_pv", { ascending: true }).order("sort_order"),
      supabase.from("products").select("id,name,hsn_code,mrp,distributor_price,pv,gst_percent").eq("active", true).order("name"),
    ]);
    setRows((pkgs as any) ?? []);
    setProducts((prods as any) ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const openNew = () => {
    setEditing(null);
    setForm({ ...emptyPkg });
    setItems([]);
    setOpen(true);
  };
  const openEdit = async (p: Pkg) => {
    setEditing(p);
    setForm({
      name: p.name,
      category: p.category,
      image_url: p.image_url ?? "",
      description: p.description ?? "",
      gst_percent: p.gst_percent,
      active: p.active,
      sort_order: p.sort_order,
    });
    const { data } = await supabase.from("package_items" as any).select("*").eq("package_id", p.id).order("sort_order");
    setItems(((data as any) ?? []).map((i: any) => ({ ...i })));
    setOpen(true);
  };

  const addItem = (productId?: string) => {
    const pr = productId ? products.find((x) => x.id === productId) : null;
    setItems([
      ...items,
      {
        product_id: pr?.id ?? null,
        product_name: pr?.name ?? "",
        hsn_code: pr?.hsn_code ?? "",
        quantity: 1,
        unit_mrp: pr?.mrp ?? 0,
        unit_dp: pr?.distributor_price ?? 0,
        unit_pv: pr?.pv ?? 0,
        gst_percent: pr?.gst_percent ?? form.gst_percent ?? 18,
        sort_order: items.length,
      },
    ]);
  };
  const updateItem = (idx: number, patch: Partial<Item>) => {
    const next = [...items];
    next[idx] = { ...next[idx], ...patch };
    setItems(next);
  };
  const removeItem = (idx: number) => setItems(items.filter((_, i) => i !== idx));

  const totals = useMemo(() => {
    let mrp = 0, dp = 0, pv = 0, gst = 0, total = 0;
    for (const it of items) {
      const q = Number(it.quantity) || 0;
      const lineMrp = (Number(it.unit_mrp) || 0) * q;
      const lineDp = (Number(it.unit_dp) || 0) * q;
      const linePv = (Number(it.unit_pv) || 0) * q;
      const lineGst = (lineDp * (Number(it.gst_percent) || 0)) / 100;
      mrp += lineMrp; dp += lineDp; pv += linePv; gst += lineGst; total += lineDp + lineGst;
    }
    return { mrp, dp, pv, gst, total };
  }, [items]);

  const save = async () => {
    if (!form.name.trim()) return toast({ title: "Package name is required", variant: "destructive" });
    if (items.length === 0) return toast({ title: "Add at least one product", variant: "destructive" });
    for (const it of items) {
      if (!it.product_name.trim()) return toast({ title: "Every item needs a product name", variant: "destructive" });
    }
    setSaving(true);
    const payload: any = {
      name: form.name.trim(),
      category: form.category,
      image_url: form.image_url || null,
      description: form.description || null,
      gst_percent: Number(form.gst_percent) || 0,
      active: form.active,
      sort_order: Number(form.sort_order) || 0,
    };
    let pkgId = editing?.id;
    if (editing) {
      const { error } = await supabase.from("packages" as any).update(payload).eq("id", editing.id);
      if (error) { setSaving(false); return toast({ title: "Save failed", description: error.message, variant: "destructive" }); }
    } else {
      const { data, error } = await supabase.from("packages" as any).insert(payload).select("id").single();
      if (error || !data) { setSaving(false); return toast({ title: "Create failed", description: error?.message, variant: "destructive" }); }
      pkgId = (data as any).id;
    }
    // replace items
    await supabase.from("package_items" as any).delete().eq("package_id", pkgId!);
    if (items.length) {
      const rowsToInsert = items.map((it, i) => ({
        package_id: pkgId,
        product_id: it.product_id,
        product_name: it.product_name.trim(),
        hsn_code: it.hsn_code || null,
        quantity: Number(it.quantity) || 1,
        unit_mrp: Number(it.unit_mrp) || 0,
        unit_dp: Number(it.unit_dp) || 0,
        unit_pv: Number(it.unit_pv) || 0,
        gst_percent: Number(it.gst_percent) || 0,
        sort_order: i,
      }));
      const { error } = await supabase.from("package_items" as any).insert(rowsToInsert);
      if (error) { setSaving(false); return toast({ title: "Item save failed", description: error.message, variant: "destructive" }); }
    }
    setSaving(false);
    toast({ title: editing ? "Package updated" : "Package created" });
    setOpen(false);
    load();
  };

  const remove = async (p: Pkg) => {
    if (!confirm(`Delete "${p.name}"?`)) return;
    const { error } = await supabase.from("packages" as any).delete().eq("id", p.id);
    if (error) return toast({ title: "Delete failed", description: error.message, variant: "destructive" });
    toast({ title: "Package deleted" });
    load();
  };

  const columns: Column<Pkg>[] = [
    { key: "name", header: "Package Name", render: (p) => <div><div className="font-medium">{p.name}</div><div className="text-xs text-[#6B7280]">{catLabel(p.category)}</div></div> },
    { key: "total_pv", header: "PV", render: (p) => <span className="font-semibold text-[#15803D]">{Number(p.total_pv).toFixed(0)}</span> },
    { key: "total_mrp", header: "Total MRP", render: (p) => money(p.total_mrp), exportValue: (p) => p.total_mrp },
    { key: "total_dp", header: "DP Price", render: (p) => money(p.total_dp), exportValue: (p) => p.total_dp },
    { key: "gst_amount", header: "GST", render: (p) => money(p.gst_amount), exportValue: (p) => p.gst_amount },
    { key: "invoice_amount", header: "Invoice Total", render: (p) => <span className="font-semibold">{money(p.invoice_amount)}</span>, exportValue: (p) => p.invoice_amount },
    {
      key: "active", header: "Status",
      render: (p) => p.active
        ? <span className="inline-flex px-2 py-0.5 rounded-full text-xs bg-[#F0FDF4] text-[#15803D]">Active</span>
        : <span className="inline-flex px-2 py-0.5 rounded-full text-xs bg-[#F3F4F6] text-[#6B7280]">Inactive</span>,
      exportValue: (p) => (p.active ? "Active" : "Inactive"),
    },
    {
      key: "actions", header: "Actions", className: "text-right w-28",
      render: (p) => (
        <div className="flex items-center justify-end gap-1">
          <Button size="icon" variant="ghost" onClick={() => openEdit(p)} aria-label="Edit"><Edit2 className="w-4 h-4" /></Button>
          <Button size="icon" variant="ghost" onClick={() => remove(p)} aria-label="Delete"><Trash2 className="w-4 h-4 text-red-600" /></Button>
        </div>
      ),
    },
  ];

  return (
    <AdminLayout>
      <PageHeader
        title="Package Master"
        subtitle="One unified module for member registration, billing, invoicing, PV and commission."
        actions={
          <Button onClick={openNew} className="bg-[#16A34A] hover:bg-[#15803D] text-white">
            <Plus className="w-4 h-4 mr-1" /> New Package
          </Button>
        }
      />

      {loading ? (
        <div className="bg-white border border-[#E5E7EB] rounded-lg p-10 text-center text-[#6B7280]">Loading…</div>
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          searchKeys={["name", "category"]}
          searchPlaceholder="Search packages by name or category…"
          exportFilename="packages"
          rowKey={(p) => p.id}
        />
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-5xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Package" : "New Package"}</DialogTitle>
          </DialogHeader>

          <FormCard>
            <FormGrid>
              <Field label="Package Name" required className="md:col-span-2">
                <Input className="h-11" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </Field>
              <Field label="Category" required>
                <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                  <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
                  <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <Field label="GST % (default)"><Input className="h-11" type="number" value={form.gst_percent} onChange={(e) => setForm({ ...form, gst_percent: Number(e.target.value) })} /></Field>
              <Field label="Sort Order"><Input className="h-11" type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })} /></Field>
              <Field label="Status">
                <div className="flex items-center gap-3 h-11">
                  <Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} />
                  <span className="text-sm text-[#6B7280]">{form.active ? "Active" : "Inactive"}</span>
                </div>
              </Field>
              <Field label="Package Image URL" className="md:col-span-2">
                <Input className="h-11" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} placeholder="https://…" />
              </Field>
              <Field label="Description" className="md:col-span-2">
                <Textarea rows={2} value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </Field>
            </FormGrid>
          </FormCard>

          <FormCard>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-base font-semibold">Products in Package</h3>
                <p className="text-xs text-[#6B7280]">Totals are recalculated automatically.</p>
              </div>
              <div className="flex items-center gap-2">
                <Select onValueChange={(v) => addItem(v)}>
                  <SelectTrigger className="h-10 w-56"><SelectValue placeholder="Add from Product Master" /></SelectTrigger>
                  <SelectContent className="max-h-72">
                    {products.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name} — {money(p.mrp)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button variant="outline" onClick={() => addItem()}><Plus className="w-4 h-4 mr-1" /> Blank row</Button>
              </div>
            </div>

            <div className="overflow-x-auto border border-[#E5E7EB] rounded-lg">
              <table className="w-full text-sm">
                <thead className="bg-[#F9FAFB] text-[#6B7280]">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium">Product</th>
                    <th className="text-right px-2 py-2 font-medium w-20">Qty</th>
                    <th className="text-right px-2 py-2 font-medium w-24">MRP</th>
                    <th className="text-right px-2 py-2 font-medium w-24">DP</th>
                    <th className="text-right px-2 py-2 font-medium w-20">PV</th>
                    <th className="text-right px-2 py-2 font-medium w-20">GST %</th>
                    <th className="text-right px-2 py-2 font-medium w-28">GST ₹</th>
                    <th className="text-right px-2 py-2 font-medium w-28">Total</th>
                    <th className="w-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {items.length === 0 && (
                    <tr><td colSpan={9} className="text-center text-[#6B7280] py-6">No products added yet.</td></tr>
                  )}
                  {items.map((it, idx) => {
                    const q = Number(it.quantity) || 0;
                    const dpLine = (Number(it.unit_dp) || 0) * q;
                    const gstLine = (dpLine * (Number(it.gst_percent) || 0)) / 100;
                    return (
                      <tr key={idx} className="border-t border-[#E5E7EB]">
                        <td className="px-3 py-2">
                          <Input value={it.product_name} onChange={(e) => updateItem(idx, { product_name: e.target.value })} className="h-9" />
                        </td>
                        <td className="px-2 py-2"><Input type="number" value={it.quantity} onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) })} className="h-9 text-right" /></td>
                        <td className="px-2 py-2"><Input type="number" value={it.unit_mrp} onChange={(e) => updateItem(idx, { unit_mrp: Number(e.target.value) })} className="h-9 text-right" /></td>
                        <td className="px-2 py-2"><Input type="number" value={it.unit_dp} onChange={(e) => updateItem(idx, { unit_dp: Number(e.target.value) })} className="h-9 text-right" /></td>
                        <td className="px-2 py-2"><Input type="number" value={it.unit_pv} onChange={(e) => updateItem(idx, { unit_pv: Number(e.target.value) })} className="h-9 text-right" /></td>
                        <td className="px-2 py-2"><Input type="number" value={it.gst_percent} onChange={(e) => updateItem(idx, { gst_percent: Number(e.target.value) })} className="h-9 text-right" /></td>
                        <td className="px-2 py-2 text-right text-[#6B7280]">{money(gstLine)}</td>
                        <td className="px-2 py-2 text-right font-medium">{money(dpLine + gstLine)}</td>
                        <td className="px-1 py-2 text-right">
                          <Button size="icon" variant="ghost" onClick={() => removeItem(idx)} aria-label="Remove"><X className="w-4 h-4 text-red-600" /></Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                {items.length > 0 && (
                  <tfoot className="bg-[#F9FAFB] font-semibold">
                    <tr className="border-t border-[#E5E7EB]">
                      <td className="px-3 py-2 text-right" colSpan={2}>Totals</td>
                      <td className="px-2 py-2 text-right">{money(totals.mrp)}</td>
                      <td className="px-2 py-2 text-right">{money(totals.dp)}</td>
                      <td className="px-2 py-2 text-right text-[#15803D]">{totals.pv.toFixed(0)} PV</td>
                      <td></td>
                      <td className="px-2 py-2 text-right">{money(totals.gst)}</td>
                      <td className="px-2 py-2 text-right text-[#15803D]">{money(totals.total)}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </FormCard>

          <FormActions>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={save} disabled={saving} className="bg-[#16A34A] hover:bg-[#15803D] text-white h-11 px-6">
              {saving ? "Saving…" : editing ? "Update Package" : "Create Package"}
            </Button>
          </FormActions>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default AdminPackageMaster;
