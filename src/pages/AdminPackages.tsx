import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  Package, Plus, Pencil, Trash2, AlertTriangle, CheckCircle2, Save, X,
} from "lucide-react";

type Pkg = {
  id: string;
  name: string;
  description: string | null;
  target_total: number;
  gst_percent: number;
  active: boolean;
  sort_order: number;
};

type Item = {
  id?: string;
  package_id?: string;
  product_name: string;
  hsn_code: string | null;
  quantity: number;
  unit_price: number;
  line_total: number;
  sort_order: number;
};

const blankItem = (sort: number): Item => ({
  product_name: "",
  hsn_code: "",
  quantity: 1,
  unit_price: 0,
  line_total: 0,
  sort_order: sort,
});

const AdminPackages = () => {
  const { toast } = useToast();
  const [packages, setPackages] = useState<Pkg[]>([]);
  const [loading, setLoading] = useState(true);
  const [editorOpen, setEditorOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Editor state
  const [pkgId, setPkgId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [targetTotal, setTargetTotal] = useState<number>(0);
  const [gstPercent, setGstPercent] = useState<number>(18);
  const [active, setActive] = useState(true);
  const [items, setItems] = useState<Item[]>([blankItem(0)]);

  const fetchPackages = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("billing_packages")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    setPackages((data as Pkg[]) || []);
    setLoading(false);
  };

  useEffect(() => { fetchPackages(); }, []);

  const resetEditor = () => {
    setPkgId(null);
    setName("");
    setDescription("");
    setTargetTotal(0);
    setGstPercent(18);
    setActive(true);
    setItems([blankItem(0)]);
  };

  const openCreate = () => {
    resetEditor();
    setEditorOpen(true);
  };

  const openEdit = async (pkg: Pkg) => {
    setPkgId(pkg.id);
    setName(pkg.name);
    setDescription(pkg.description || "");
    setTargetTotal(Number(pkg.target_total));
    setGstPercent(Number(pkg.gst_percent));
    setActive(pkg.active);
    const { data } = await supabase
      .from("billing_package_items")
      .select("*")
      .eq("package_id", pkg.id)
      .order("sort_order", { ascending: true });
    setItems(((data as Item[]) || []).length ? (data as Item[]) : [blankItem(0)]);
    setEditorOpen(true);
  };

  const updateItem = (idx: number, patch: Partial<Item>) => {
    setItems((prev) => prev.map((it, i) => {
      if (i !== idx) return it;
      const merged = { ...it, ...patch };
      const qty = Number(merged.quantity) || 0;
      const price = Number(merged.unit_price) || 0;
      merged.line_total = +(qty * price).toFixed(2);
      return merged;
    }));
  };

  const addItem = () => setItems((p) => [...p, blankItem(p.length)]);
  const removeItem = (idx: number) =>
    setItems((p) => p.length === 1 ? p : p.filter((_, i) => i !== idx));

  const itemsTotal = useMemo(
    () => +items.reduce((s, it) => s + (Number(it.line_total) || 0), 0).toFixed(2),
    [items]
  );

  const diff = +(itemsTotal - Number(targetTotal || 0)).toFixed(2);
  const matches = Math.abs(diff) < 0.01 && Number(targetTotal) > 0;

  // GST split (target is GST-inclusive)
  const gstFactor = 1 + (Number(gstPercent) || 0) / 100;
  const baseAmount = +((Number(targetTotal) || 0) / gstFactor).toFixed(2);
  const gstAmount = +((Number(targetTotal) || 0) - baseAmount).toFixed(2);

  const save = async () => {
    if (!name.trim()) {
      toast({ title: "Name required", variant: "destructive" });
      return;
    }
    if (!targetTotal || targetTotal <= 0) {
      toast({ title: "Set a target total greater than 0", variant: "destructive" });
      return;
    }
    const validItems = items.filter((it) => it.product_name.trim());
    if (validItems.length === 0) {
      toast({ title: "Add at least one product", variant: "destructive" });
      return;
    }
    if (!matches) {
      toast({
        title: "Total mismatch",
        description: `Items total ₹${itemsTotal} ≠ target ₹${targetTotal}. Adjust prices.`,
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    const { data: userData } = await supabase.auth.getUser();
    const payload = {
      name: name.trim(),
      description: description.trim() || null,
      target_total: targetTotal,
      gst_percent: gstPercent,
      active,
      created_by: userData.user?.id,
    };

    let savedId = pkgId;
    if (pkgId) {
      const { error } = await supabase.from("billing_packages").update(payload).eq("id", pkgId);
      if (error) {
        toast({ title: "Error", description: error.message, variant: "destructive" });
        setSaving(false); return;
      }
    } else {
      const { data, error } = await supabase
        .from("billing_packages").insert(payload).select("id").single();
      if (error || !data) {
        toast({ title: "Error", description: error?.message, variant: "destructive" });
        setSaving(false); return;
      }
      savedId = data.id;
    }

    // Replace items
    if (pkgId) {
      await supabase.from("billing_package_items").delete().eq("package_id", pkgId);
    }
    const itemRows = validItems.map((it, idx) => ({
      package_id: savedId!,
      product_name: it.product_name.trim(),
      hsn_code: it.hsn_code?.toString().trim() || null,
      quantity: Number(it.quantity) || 1,
      unit_price: Number(it.unit_price) || 0,
      line_total: Number(it.line_total) || 0,
      sort_order: idx,
    }));
    const { error: itErr } = await supabase.from("billing_package_items").insert(itemRows);
    if (itErr) {
      toast({ title: "Items error", description: itErr.message, variant: "destructive" });
      setSaving(false); return;
    }

    toast({ title: pkgId ? "Package updated" : "Package created" });
    setSaving(false);
    setEditorOpen(false);
    resetEditor();
    fetchPackages();
  };

  const toggleActive = async (pkg: Pkg) => {
    const { error } = await supabase
      .from("billing_packages")
      .update({ active: !pkg.active })
      .eq("id", pkg.id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else fetchPackages();
  };

  const remove = async (pkg: Pkg) => {
    if (!confirm(`Delete package "${pkg.name}"? This cannot be undone.`)) return;
    const { error } = await supabase.from("billing_packages").delete().eq("id", pkg.id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else { toast({ title: "Deleted" }); fetchPackages(); }
  };

  const distributeEvenly = () => {
    const valid = items.filter((it) => it.product_name.trim());
    if (!valid.length || !targetTotal) return;
    const totalQty = valid.reduce((s, it) => s + (Number(it.quantity) || 1), 0);
    const perUnit = +(Number(targetTotal) / totalQty).toFixed(2);
    setItems((prev) => prev.map((it) => {
      if (!it.product_name.trim()) return it;
      const qty = Number(it.quantity) || 1;
      const lt = +(qty * perUnit).toFixed(2);
      return { ...it, unit_price: perUnit, line_total: lt };
    }));
    toast({ title: "Prices distributed evenly" });
  };

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
            <Package className="w-6 h-6 text-primary" /> Billing Packages
          </h1>
          <Button onClick={openCreate} className="gap-2">
            <Plus className="w-4 h-4" /> New Package
          </Button>
        </div>

        <p className="text-sm text-muted-foreground">
          Create flexible packages (e.g. ₹5,200 / ₹13,000 / ₹15,000). All product prices are GST-inclusive.
          The system auto-validates that items total equals the package price and splits GST automatically.
        </p>

        {loading ? (
          <p className="text-center py-8 text-muted-foreground">Loading...</p>
        ) : packages.length === 0 ? (
          <Card><CardContent className="p-8 text-center text-muted-foreground">
            No packages yet. Click <strong>New Package</strong> to create one.
          </CardContent></Card>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {packages.map((pkg) => {
              const factor = 1 + Number(pkg.gst_percent) / 100;
              const base = +(Number(pkg.target_total) / factor).toFixed(2);
              const gst = +(Number(pkg.target_total) - base).toFixed(2);
              return (
                <Card key={pkg.id} className="border-border hover:shadow-md transition">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display font-bold text-foreground">{pkg.name}</h3>
                        {pkg.description && <p className="text-xs text-muted-foreground line-clamp-2">{pkg.description}</p>}
                      </div>
                      <Badge variant={pkg.active ? "default" : "secondary"}>
                        {pkg.active ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                    <div className="bg-primary/5 rounded-lg p-3 text-center">
                      <p className="text-2xl font-bold text-primary">₹{Number(pkg.target_total).toLocaleString("en-IN")}</p>
                      <p className="text-[10px] text-muted-foreground">GST Included ({pkg.gst_percent}%)</p>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="bg-secondary/50 rounded p-2">
                        <p className="text-muted-foreground">Base</p>
                        <p className="font-semibold text-foreground">₹{base.toLocaleString("en-IN")}</p>
                      </div>
                      <div className="bg-secondary/50 rounded p-2">
                        <p className="text-muted-foreground">GST</p>
                        <p className="font-semibold text-foreground">₹{gst.toLocaleString("en-IN")}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2">
                      <div className="flex items-center gap-2">
                        <Switch checked={pkg.active} onCheckedChange={() => toggleActive(pkg)} />
                        <span className="text-xs text-muted-foreground">Active</span>
                      </div>
                      <div className="flex gap-1">
                        <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => openEdit(pkg)}>
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button size="icon" variant="outline" className="h-8 w-8 text-destructive" onClick={() => remove(pkg)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Editor */}
      <Dialog open={editorOpen} onOpenChange={(o) => { setEditorOpen(o); if (!o) resetEditor(); }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{pkgId ? "Edit Package" : "New Package"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Package Name *</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Premium Package ₹15,000" />
              </div>
              <div className="space-y-1.5">
                <Label>Target Total (GST incl.) *</Label>
                <Input type="number" min={0} value={targetTotal}
                  onChange={(e) => setTargetTotal(Number(e.target.value))} placeholder="15000" />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>GST %</Label>
                <Input type="number" min={0} max={100} value={gstPercent}
                  onChange={(e) => setGstPercent(Number(e.target.value))} />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <Label>Description</Label>
                <Input value={description} onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short tagline (optional)" />
              </div>
            </div>

            {/* GST split preview */}
            <div className="grid grid-cols-3 gap-2 bg-secondary/40 rounded-lg p-3 text-center">
              <div>
                <p className="text-[10px] text-muted-foreground">Total (incl. GST)</p>
                <p className="font-bold text-foreground">₹{Number(targetTotal || 0).toLocaleString("en-IN")}</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground">Base Amount</p>
                <p className="font-bold text-foreground">₹{baseAmount.toLocaleString("en-IN")}</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground">GST ({gstPercent}%)</p>
                <p className="font-bold text-primary">₹{gstAmount.toLocaleString("en-IN")}</p>
              </div>
            </div>

            {/* Items */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Products *</Label>
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={distributeEvenly}>
                    Auto-distribute
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={addItem} className="gap-1">
                    <Plus className="w-3.5 h-3.5" /> Add
                  </Button>
                </div>
              </div>

              <div className="border rounded-lg overflow-hidden">
                <div className="grid grid-cols-12 gap-2 px-3 py-2 bg-muted/50 text-[11px] font-semibold text-muted-foreground">
                  <div className="col-span-4">Product</div>
                  <div className="col-span-2">HSN</div>
                  <div className="col-span-1 text-right">Qty</div>
                  <div className="col-span-2 text-right">Unit ₹</div>
                  <div className="col-span-2 text-right">Total ₹</div>
                  <div className="col-span-1"></div>
                </div>
                <div className="divide-y">
                  {items.map((it, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 px-3 py-2 items-center">
                      <Input className="col-span-4 h-8 text-xs" value={it.product_name}
                        onChange={(e) => updateItem(idx, { product_name: e.target.value })}
                        placeholder="Product name" />
                      <Input className="col-span-2 h-8 text-xs" value={it.hsn_code || ""}
                        onChange={(e) => updateItem(idx, { hsn_code: e.target.value })}
                        placeholder="HSN" />
                      <Input className="col-span-1 h-8 text-xs text-right" type="number" min={0}
                        value={it.quantity} onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) })} />
                      <Input className="col-span-2 h-8 text-xs text-right" type="number" min={0} step="0.01"
                        value={it.unit_price}
                        onChange={(e) => updateItem(idx, { unit_price: Number(e.target.value) })} />
                      <div className="col-span-2 text-right text-xs font-semibold text-foreground">
                        ₹{Number(it.line_total || 0).toLocaleString("en-IN")}
                      </div>
                      <Button type="button" size="icon" variant="ghost"
                        className="col-span-1 h-7 w-7 text-destructive justify-self-end"
                        onClick={() => removeItem(idx)} disabled={items.length === 1}>
                        <X className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Validation */}
              <div className={`rounded-lg p-3 flex items-center gap-2 text-sm ${
                matches ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"
              }`}>
                {matches ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                <div className="flex-1">
                  <p className="font-semibold">
                    Items Total: ₹{itemsTotal.toLocaleString("en-IN")}
                    {" / "}
                    Target: ₹{Number(targetTotal || 0).toLocaleString("en-IN")}
                  </p>
                  {!matches && (
                    <p className="text-xs">
                      Difference: {diff > 0 ? "+" : ""}₹{diff.toLocaleString("en-IN")} — adjust prices to match.
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Switch checked={active} onCheckedChange={setActive} />
              <Label className="cursor-pointer">Active (visible to customers)</Label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditorOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={save} disabled={saving} className="gap-2">
              <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save Package"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default AdminPackages;
