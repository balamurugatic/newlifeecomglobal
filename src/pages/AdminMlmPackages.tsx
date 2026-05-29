import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Boxes, Plus, Trash2, Save, FileDown, FileSpreadsheet, Search } from "lucide-react";
import { exportToExcel, exportToPDF } from "@/lib/exportUtils";

type Pkg = {
  id: string;
  name: string;
  image_url: string | null;
  description: string | null;
  amount: number;
  pv: number;
  active: boolean;
  sort_order: number;
};

type PkgProduct = { id?: string; package_id?: string; product_name: string; quantity: number; sort_order: number };

const empty: Omit<Pkg, "id"> = { name: "", image_url: "", description: "", amount: 0, pv: 0, active: true, sort_order: 0 };

const AdminMlmPackages = () => {
  const [rows, setRows] = useState<Pkg[]>([]);
  const [products, setProducts] = useState<Record<string, PkgProduct[]>>({});
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Pkg | null>(null);
  const [items, setItems] = useState<PkgProduct[]>([]);
  const [query, setQuery] = useState("");
  const { toast } = useToast();

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("mlm_packages").select("*").order("sort_order");
    setRows((data || []) as Pkg[]);
    const { data: pp } = await supabase.from("mlm_package_products").select("*").order("sort_order");
    const byPkg: Record<string, PkgProduct[]> = {};
    (pp || []).forEach((r: any) => {
      (byPkg[r.package_id] ||= []).push(r);
    });
    setProducts(byPkg);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const startNew = () => {
    setEditing({ id: "", ...empty });
    setItems([]);
  };

  const startEdit = (p: Pkg) => {
    setEditing({ ...p });
    setItems(products[p.id] || []);
  };

  const save = async () => {
    if (!editing) return;
    if (!editing.name.trim()) {
      toast({ title: "Name required", variant: "destructive" });
      return;
    }
    const payload = {
      name: editing.name.trim(),
      image_url: editing.image_url || null,
      description: editing.description || null,
      amount: Number(editing.amount) || 0,
      pv: Number(editing.pv) || 0,
      active: editing.active,
      sort_order: Number(editing.sort_order) || 0,
    };
    let pkgId = editing.id;
    if (pkgId) {
      const { error } = await supabase.from("mlm_packages").update(payload).eq("id", pkgId);
      if (error) return toast({ title: error.message, variant: "destructive" });
    } else {
      const { data, error } = await supabase.from("mlm_packages").insert(payload).select("id").single();
      if (error) return toast({ title: error.message, variant: "destructive" });
      pkgId = data!.id;
    }
    await supabase.from("mlm_package_products").delete().eq("package_id", pkgId);
    if (items.length) {
      await supabase
        .from("mlm_package_products")
        .insert(items.map((i, idx) => ({ package_id: pkgId, product_name: i.product_name, quantity: i.quantity, sort_order: idx })));
    }
    toast({ title: "Package saved" });
    setEditing(null);
    load();
  };

  const remove = async (id: string) => {
    if (!confirm("Delete package?")) return;
    await supabase.from("mlm_packages").delete().eq("id", id);
    toast({ title: "Deleted" });
    load();
  };

  const toggleActive = async (p: Pkg) => {
    await supabase.from("mlm_packages").update({ active: !p.active }).eq("id", p.id);
    load();
  };

  const filtered = rows.filter((r) => r.name.toLowerCase().includes(query.toLowerCase()));

  const exportRows = filtered.map((r) => ({
    Name: r.name,
    Amount: r.amount,
    PV: r.pv,
    Products: (products[r.id] || []).map((x) => `${x.product_name} x${x.quantity}`).join("; "),
    Active: r.active ? "Yes" : "No",
  }));

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <Boxes className="w-6 h-6" /> Package Management
          </h1>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => exportToExcel(exportRows, "packages")}>
              <FileSpreadsheet className="w-4 h-4 mr-1" /> Excel
            </Button>
            <Button variant="outline" size="sm" onClick={() => exportToPDF("Packages", ["Name", "Amount", "PV", "Products", "Active"], exportRows.map((r) => [r.Name, r.Amount, r.PV, r.Products, r.Active]), "packages")}>
              <FileDown className="w-4 h-4 mr-1" /> PDF
            </Button>
            <Button onClick={startNew} className="rounded-full">
              <Plus className="w-4 h-4 mr-1" /> Add Package
            </Button>
          </div>
        </div>

        <div className="relative max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>

        {editing && (
          <Card>
            <CardContent className="p-6 space-y-4">
              <h2 className="font-bold">{editing.id ? "Edit" : "New"} Package</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label>Name *</Label>
                  <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                </div>
                <div>
                  <Label>Image URL</Label>
                  <Input value={editing.image_url || ""} onChange={(e) => setEditing({ ...editing, image_url: e.target.value })} />
                </div>
                <div>
                  <Label>Amount (₹)</Label>
                  <Input type="number" value={editing.amount} onChange={(e) => setEditing({ ...editing, amount: Number(e.target.value) })} />
                </div>
                <div>
                  <Label>PV</Label>
                  <Input type="number" value={editing.pv} onChange={(e) => setEditing({ ...editing, pv: Number(e.target.value) })} />
                </div>
                <div>
                  <Label>Sort Order</Label>
                  <Input type="number" value={editing.sort_order} onChange={(e) => setEditing({ ...editing, sort_order: Number(e.target.value) })} />
                </div>
                <div className="flex items-end gap-2">
                  <Switch checked={editing.active} onCheckedChange={(v) => setEditing({ ...editing, active: v })} />
                  <Label>Active</Label>
                </div>
              </div>
              <div>
                <Label>Description</Label>
                <Textarea value={editing.description || ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Products in Package</Label>
                  <Button size="sm" variant="outline" onClick={() => setItems([...items, { product_name: "", quantity: 1, sort_order: items.length }])}>
                    <Plus className="w-3 h-3 mr-1" /> Add Product
                  </Button>
                </div>
                {items.map((it, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <Input placeholder="Product name" value={it.product_name} onChange={(e) => setItems(items.map((x, i) => (i === idx ? { ...x, product_name: e.target.value } : x)))} />
                    <Input type="number" className="w-24" placeholder="Qty" value={it.quantity} onChange={(e) => setItems(items.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) } : x)))} />
                    <Button size="icon" variant="ghost" onClick={() => setItems(items.filter((_, i) => i !== idx))}>
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2 pt-2">
                <Button onClick={save}>
                  <Save className="w-4 h-4 mr-1" /> Save
                </Button>
                <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {loading ? (
          <p className="text-center py-8 text-muted-foreground">Loading…</p>
        ) : (
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40">
                  <tr>
                    <th className="text-left p-3">Name</th>
                    <th className="text-left p-3">Amount</th>
                    <th className="text-left p-3">PV</th>
                    <th className="text-left p-3">Products</th>
                    <th className="text-left p-3">Active</th>
                    <th className="text-right p-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr key={r.id} className="border-t border-border">
                      <td className="p-3 font-medium">{r.name}</td>
                      <td className="p-3">₹{r.amount}</td>
                      <td className="p-3">{r.pv}</td>
                      <td className="p-3 text-xs text-muted-foreground">{(products[r.id] || []).length} item(s)</td>
                      <td className="p-3">
                        <Switch checked={r.active} onCheckedChange={() => toggleActive(r)} />
                      </td>
                      <td className="p-3 text-right space-x-2">
                        <Button size="sm" variant="outline" onClick={() => startEdit(r)}>Edit</Button>
                        <Button size="sm" variant="ghost" onClick={() => remove(r.id)}>
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {!filtered.length && (
                    <tr>
                      <td colSpan={6} className="text-center py-8 text-muted-foreground">No packages yet</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminMlmPackages;
