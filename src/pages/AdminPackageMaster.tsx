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
import { computeLine, computePackageTotals } from "@/lib/packagePricing";
import { packageConfirmationMatches, previewPackageDeletion, permanentlyDeletePackage, PackageDeletionPreview } from "@/lib/packageDeletion";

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
  gst_amount: number;
  invoice_amount: number;
  pv_override: number | null;
  active: boolean;
  sort_order: number;
};

type Item = {
  product_id: string | null;
  product_name: string;
  hsn_code: string | null;
  quantity: number;
  unit_mrp: number;
  unit_pv: number;
  gst_percent: number;
};

type Product = {
  id: string;
  name: string;
  hsn_code: string | null;
  mrp: number;
  pv: number;
  gst_percent: number;
};

const emptyForm = {
  name: "",
  category: "other",
  image_url: "",
  description: "",
  pv_override: "" as string, // blank = auto
  active: true,
  sort_order: 0,
};

const money = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const num = (v: any) => (v === "" || v === null || v === undefined ? 0 : Number(v)) || 0;

const AdminPackageMaster = () => {
  const { toast } = useToast();
  const [rows, setRows] = useState<Pkg[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Pkg | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [items, setItems] = useState<Item[]>([]);
  const [deletePreview, setDeletePreview] = useState<PackageDeletionPreview | null>(null);
  const [deleteName, setDeleteName] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [checkingDelete, setCheckingDelete] = useState(false);

  const load = async () => {
    setLoading(true);
    const [{ data: pkgs }, { data: prods }] = await Promise.all([
      supabase.from("packages" as any).select("*").order("sort_order").order("total_pv"),
      supabase.from("products").select("id,name,hsn_code,mrp,pv,gst_percent").eq("active", true).order("name"),
    ]);
    setRows((pkgs as any) ?? []);
    setProducts((prods as any) ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const openNew = () => {
    setEditing(null);
    setForm({ ...emptyForm });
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
      pv_override: p.pv_override == null ? "" : String(p.pv_override),
      active: p.active,
      sort_order: p.sort_order,
    });
    const { data } = await supabase.from("package_items" as any).select("*").eq("package_id", p.id).order("sort_order");
    setItems(((data as any) ?? []).map((i: any) => ({
      product_id: i.product_id,
      product_name: i.product_name,
      hsn_code: i.hsn_code,
      quantity: Number(i.quantity),
      unit_mrp: Number(i.unit_mrp),
      unit_pv: Number(i.unit_pv),
      gst_percent: Number(i.gst_percent),
    })));
    setOpen(true);
  };

  const addItem = (productId: string) => {
    const pr = products.find((x) => x.id === productId);
    if (!pr) return;
    setItems([
      ...items,
      {
        product_id: pr.id,
        product_name: pr.name,
        hsn_code: pr.hsn_code ?? "",
        quantity: 1,
        unit_mrp: Number(pr.mrp ?? 0),
        unit_pv: Number(pr.pv ?? 0),
        gst_percent: Number(pr.gst_percent ?? 0),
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
    const t = computePackageTotals(items.map((it) => ({
      quantity: num(it.quantity),
      unit_mrp: num(it.unit_mrp),
      unit_pv: num(it.unit_pv),
      gst_percent: num(it.gst_percent),
    })));
    const override = form.pv_override.trim() === "" ? null : Number(form.pv_override);
    const displayPv = override != null && !isNaN(override) ? override : t.pv;
    return { ...t, pv: displayPv, computedPv: t.pv };
  }, [items, form.pv_override]);

  const save = async () => {
    if (!form.name.trim()) return toast({ title: "Package name is required", variant: "destructive" });
    if (items.length === 0) return toast({ title: "Add at least one product", variant: "destructive" });
    for (const it of items) {
      if (!it.product_id) return toast({ title: "Every row needs a product from the Product Master", variant: "destructive" });
      if (num(it.quantity) < 1) return toast({ title: "Quantity must be at least 1", variant: "destructive" });
    }
    if (totals.mrp <= 0) {
      return toast({ title: "Package price cannot be zero — check MRP / quantity on products", variant: "destructive" });
    }
    if (totals.pv < 0) {
      return toast({ title: "Package PV cannot be negative", variant: "destructive" });
    }

    setSaving(true);
    const override = form.pv_override.trim() === "" ? null : Number(form.pv_override);
    const payload: any = {
      name: form.name.trim(),
      category: form.category,
      image_url: form.image_url || null,
      description: form.description || null,
      pv_override: override != null && !isNaN(override) ? override : null,
      active: form.active,
      sort_order: Number(form.sort_order) || 0,
      gst_percent: 0,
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
    // replace items — trigger recomputes MRP / GST / PV / grand total
    await supabase.from("package_items" as any).delete().eq("package_id", pkgId!);
    const rowsToInsert = items.map((it, i) => ({
      package_id: pkgId,
      product_id: it.product_id,
      product_name: it.product_name.trim(),
      hsn_code: it.hsn_code || null,
      quantity: num(it.quantity) || 1,
      unit_mrp: num(it.unit_mrp),
      unit_dp: 0,
      unit_pv: num(it.unit_pv),
      gst_percent: num(it.gst_percent),
      sort_order: i,
    }));
    const { error: itemErr } = await supabase.from("package_items" as any).insert(rowsToInsert);
    if (itemErr) { setSaving(false); return toast({ title: "Item save failed", description: itemErr.message, variant: "destructive" }); }

    setSaving(false);
    toast({ title: editing ? "Package updated" : "Package created" });
    setOpen(false);
    load();
  };

  const remove = async (p: Pkg) => {
    setCheckingDelete(true);
    try {
      const preview = await previewPackageDeletion(p.id);
      setDeleteName("");
      setDeletePreview(preview);
    } catch (error) {
      toast({ title: "Could not check package", description: (error as Error).message, variant: "destructive" });
    } finally { setCheckingDelete(false); }
  };

  const confirmDelete = async () => {
    if (!deletePreview || deleting || !packageConfirmationMatches(deleteName, deletePreview.name)) return;
    setDeleting(true);
    try {
      await permanentlyDeletePackage(deletePreview.id, deleteName, deletePreview.name);
      toast({ title: "Package permanently deleted", description: "Existing E-PIN records and history were preserved." });
      setDeletePreview(null);
      await load();
    } catch (error) {
      toast({ title: "Delete failed", description: (error as Error).message, variant: "destructive" });
    } finally { setDeleting(false); }
  };

  const columns: Column<Pkg>[] = [
    { key: "name", header: "Package Name", render: (p) => <div><div className="font-medium">{p.name}</div><div className="text-xs text-[#6B7280]">{catLabel(p.category)}</div></div> },
    { key: "total_pv", header: "PV", render: (p) => <span className="font-semibold text-[#15803D]">{Number(p.total_pv).toFixed(0)}</span> },
    { key: "total_mrp", header: "Price (MRP)", render: (p) => <span className="font-semibold">{money(p.total_mrp)}</span>, exportValue: (p) => p.total_mrp },
    { key: "gst_amount", header: "Included GST", render: (p) => money(p.gst_amount), exportValue: (p) => p.gst_amount },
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
          <Button size="icon" variant="ghost" onClick={() => remove(p)} disabled={checkingDelete || deleting} aria-label={`Delete ${p.name}`}><Trash2 className="w-4 h-4 text-red-600" /></Button>
        </div>
      ),
    },
  ];

  return (
    <AdminLayout>
      <PageHeader
        title="Package Master"
        subtitle="One price — MRP. GST is included in MRP and totals recalculate automatically."
        actions={
          <Button onClick={openNew} className="bg-[#16A34A] hover:bg-[#15803D] text-white">
            <Plus className="w-4 h-4 mr-1" /> New Package
          </Button>
        }
      />

      {loading ? (
        <div className="text-center text-[#6B7280] py-10">Loading…</div>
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

      <Dialog open={!!deletePreview} onOpenChange={(value) => { if (!value && !deleting) setDeletePreview(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete Package Permanently</DialogTitle></DialogHeader>
          {deletePreview && <>
            <p>Delete <strong>{deletePreview.name}</strong> and its {deletePreview.items} product line(s)? This cannot be undone.</p>
            <p>{deletePreview.linked_epins} existing E-PIN(s) will lose only their package link. Their PV, amount, ownership, status and transfer history will stay unchanged. Members and commissions will not be deleted.</p>
            <p className="text-sm text-destructive">For future registrations using these E-PINs, an active package matching the E-PIN PV is required. {deletePreview.replacement_packages === 0 ? "No other active package has this package's PV. Add a replacement before deleting if these E-PINs still need to be used." : `${deletePreview.replacement_packages} other active package(s) have this package's PV.`}</p>
            <label htmlFor="delete-package-name" className="text-sm font-medium">Type the package name to confirm</label>
            <Input id="delete-package-name" value={deleteName} onChange={(e) => setDeleteName(e.target.value)} disabled={deleting} autoComplete="off" />
            <div className="flex justify-end gap-2">
              <Button variant="outline" disabled={deleting} onClick={() => setDeletePreview(null)}>Cancel</Button>
              <Button variant="destructive" disabled={deleting || !packageConfirmationMatches(deleteName, deletePreview.name)} onClick={confirmDelete}>{deleting ? "Deleting…" : "Delete Permanently"}</Button>
            </div>
          </>}
        </DialogContent>
      </Dialog>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto">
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
              <Field label="Manual PV (optional)" hint="Leave blank to auto-total from products.">
                <Input
                  className="h-11"
                  type="number"
                  placeholder={`Auto: ${totals.computedPv.toFixed(0)}`}
                  value={form.pv_override}
                  onChange={(e) => setForm({ ...form, pv_override: e.target.value })}
                />
              </Field>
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
            <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
              <div>
                <h3 className="text-base font-semibold">Products in Package</h3>
                <p className="text-xs text-[#6B7280]">Pick a product, set the quantity — MRP, GST and PV calculate themselves.</p>
              </div>
              <Select onValueChange={(v) => addItem(v)}>
                <SelectTrigger className="h-10 w-full sm:w-64"><SelectValue placeholder="+ Add product from Product Master" /></SelectTrigger>
                <SelectContent className="max-h-72">
                  {products.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name} — {money(p.mrp)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="overflow-x-auto border border-[#E5E7EB] rounded-lg">
              <table className="w-full text-sm">
                <thead className="bg-[#F9FAFB] text-[#6B7280]">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium min-w-[200px]">Product</th>
                    <th className="text-right px-2 py-2 font-medium w-20">Qty</th>
                    <th className="text-right px-2 py-2 font-medium w-24">MRP</th>
                    <th className="text-right px-2 py-2 font-medium w-20">PV</th>
                    <th className="text-right px-2 py-2 font-medium w-20">GST %</th>
                    <th className="text-right px-2 py-2 font-medium w-28">GST ₹</th>
                    <th className="text-right px-2 py-2 font-medium w-28">Total</th>
                    <th className="w-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {items.length === 0 && (
                    <tr><td colSpan={8} className="text-center text-[#6B7280] py-6">No products added yet.</td></tr>
                  )}
                  {items.map((it, idx) => {
                    const { lineTotal, gstAmount } = computeLine(num(it.unit_mrp), num(it.quantity), num(it.gst_percent));
                    return (
                      <tr key={idx} className="border-t border-[#E5E7EB] align-top">
                        <td className="px-3 py-2 font-medium">{it.product_name}</td>
                        <td className="px-2 py-2"><Input type="number" min={1} value={it.quantity} onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) })} className="h-9 text-right" /></td>
                        <td className="px-2 py-2"><Input type="number" value={it.unit_mrp} onChange={(e) => updateItem(idx, { unit_mrp: Number(e.target.value) })} className="h-9 text-right" /></td>
                        <td className="px-2 py-2"><Input type="number" value={it.unit_pv} onChange={(e) => updateItem(idx, { unit_pv: Number(e.target.value) })} className="h-9 text-right" /></td>
                        <td className="px-2 py-2"><Input type="number" value={it.gst_percent} onChange={(e) => updateItem(idx, { gst_percent: Number(e.target.value) })} className="h-9 text-right" /></td>
                        <td className="px-2 py-2 text-right text-[#6B7280]">{money(gstAmount)}</td>
                        <td className="px-2 py-2 text-right font-medium">{money(lineTotal)}</td>
                        <td className="px-1 py-2 text-right">
                          <Button size="icon" variant="ghost" onClick={() => removeItem(idx)} aria-label="Remove"><X className="w-4 h-4 text-red-600" /></Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {items.length > 0 && (
              <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="rounded-lg border border-[#E5E7EB] p-3">
                  <div className="text-xs text-[#6B7280]">Total PV {form.pv_override.trim() !== "" && <span className="text-[#15803D]">(manual)</span>}</div>
                  <div className="text-base font-semibold text-[#15803D]">{Number(totals.pv).toFixed(0)}</div>
                </div>
                <div className="rounded-lg border border-[#E5E7EB] p-3">
                  <div className="text-xs text-[#6B7280]">Included GST</div>
                  <div className="text-base font-semibold">{money(totals.gst)}</div>
                </div>
                <div className="rounded-lg border border-[#E5E7EB] p-3">
                  <div className="text-xs text-[#6B7280]">Total MRP</div>
                  <div className="text-base font-semibold">{money(totals.mrp)}</div>
                </div>
                <div className="rounded-lg border border-[#16A34A] bg-[#F0FDF4] p-3">
                  <div className="text-xs text-[#15803D]">Package Price</div>
                  <div className="text-base font-bold text-[#15803D]">{money(totals.grandTotal)}</div>
                </div>
              </div>
            )}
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
