import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ArrowLeft, Plus, Search, Trash2, Edit, Upload, Image as ImageIcon, Tag, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const GST_RATES = [0, 5, 12, 18, 28];

const BillingProducts = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", hsn_code: "", gst_percent: "18", price: "", mrp: "", discount_price: "", unit: "PCS", category: "Health Care", description: "" });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [catOpen, setCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [editCatId, setEditCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState("");

  useEffect(() => { if (!loading && !user) navigate("/training/login"); }, [user, loading]);

  const fetchCategories = async () => {
    const { data } = await supabase.from("product_categories").select("*").order("sort_order");
    if (data) setCategories(data);
  };

  const fetchProducts = async () => {
    const { data } = await supabase.from("products").select("*").order("created_at", { ascending: false });
    if (data) setProducts(data);
  };

  useEffect(() => { if (user) { fetchProducts(); fetchCategories(); } }, [user]);

  const uploadImage = async (file: File, productId: string): Promise<string | null> => {
    const ext = file.name.split(".").pop();
    const path = `${productId}.${ext}`;
    const { error } = await supabase.storage.from("product-images").upload(path, file, { upsert: true });
    if (error) { toast({ title: "Upload failed", description: error.message, variant: "destructive" }); return null; }
    const { data } = supabase.storage.from("product-images").getPublicUrl(path);
    return data.publicUrl;
  };

  const handleSubmit = async () => {
    if (!form.name.trim() || !form.price) { toast({ title: "Name and price required", variant: "destructive" }); return; }
    setUploading(true);

    const payload: any = {
      name: form.name,
      hsn_code: form.hsn_code || null,
      gst_percent: Number(form.gst_percent),
      price: Number(form.price),
      mrp: Number(form.mrp) || 0,
      discount_price: Number(form.discount_price) || 0,
      unit: form.unit,
      category: form.category,
      description: form.description || null,
    };

    if (editId) {
      if (imageFile) {
        const url = await uploadImage(imageFile, editId);
        if (url) payload.image_url = url;
      }
      const { error } = await supabase.from("products").update(payload).eq("id", editId);
      if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); setUploading(false); return; }
      toast({ title: "Product updated" });
    } else {
      const { data, error } = await supabase.from("products").insert({ ...payload, created_by: user?.id }).select().single();
      if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); setUploading(false); return; }
      if (imageFile && data) {
        const url = await uploadImage(imageFile, data.id);
        if (url) await supabase.from("products").update({ image_url: url }).eq("id", data.id);
      }
      toast({ title: "Product added" });
    }

    resetForm();
    setOpen(false);
    setUploading(false);
    fetchProducts();
  };

  const resetForm = () => {
    setForm({ name: "", hsn_code: "", gst_percent: "18", price: "", mrp: "", discount_price: "", unit: "PCS", category: "Health Care", description: "" });
    setEditId(null);
    setImageFile(null);
    setImagePreview(null);
  };

  const handleEdit = (p: any) => {
    setEditId(p.id);
    setForm({
      name: p.name,
      hsn_code: p.hsn_code || "",
      gst_percent: String(p.gst_percent),
      price: String(p.price),
      mrp: String(p.mrp || ""),
      discount_price: String(p.discount_price || ""),
      unit: p.unit,
      category: p.category || "Health Care",
      description: p.description || "",
    });
    setImagePreview(p.image_url || null);
    setImageFile(null);
    setOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this product?")) return;
    await supabase.from("products").delete().eq("id", id);
    await supabase.storage.from("product-images").remove([`${id}.jpg`, `${id}.png`, `${id}.jpeg`, `${id}.webp`]);
    fetchProducts();
    toast({ title: "Product deleted" });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const filtered = products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border px-4 py-4">
        <div className="max-w-6xl mx-auto flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/billing")}><ArrowLeft className="h-5 w-5" /></Button>
          <h1 className="text-xl font-bold font-[var(--font-display)]">Products</h1>
        </div>
      </header>
       <main className="max-w-6xl mx-auto p-4 md:p-6 space-y-4">
        {/* Category Management */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold flex items-center gap-2"><Tag className="h-4 w-4" /> Categories</h2>
              <Dialog open={catOpen} onOpenChange={(v) => { setCatOpen(v); if (!v) { setNewCatName(""); setEditCatId(null); setEditCatName(""); } }}>
                <DialogTrigger asChild>
                  <Button size="sm" variant="outline"><Plus className="h-3 w-3 mr-1" /> Add</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>{editCatId ? "Edit" : "Add"} Category</DialogTitle></DialogHeader>
                  <div className="space-y-3">
                    <div><Label>Category Name *</Label><Input value={editCatId ? editCatName : newCatName} onChange={e => editCatId ? setEditCatName(e.target.value) : setNewCatName(e.target.value)} /></div>
                    <Button className="w-full" onClick={async () => {
                      if (editCatId) {
                        if (!editCatName.trim()) return;
                        const oldCat = categories.find(c => c.id === editCatId);
                        const { error } = await supabase.from("product_categories").update({ name: editCatName.trim() }).eq("id", editCatId);
                        if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
                        // Update products with old category name
                        if (oldCat) await supabase.from("products").update({ category: editCatName.trim() }).eq("category", oldCat.name);
                        toast({ title: "Category updated" });
                      } else {
                        if (!newCatName.trim()) return;
                        const { error } = await supabase.from("product_categories").insert({ name: newCatName.trim(), sort_order: categories.length });
                        if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
                        toast({ title: "Category added" });
                      }
                      setCatOpen(false); setNewCatName(""); setEditCatId(null); setEditCatName("");
                      fetchCategories(); fetchProducts();
                    }}>{editCatId ? "Update" : "Add"} Category</Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
            <div className="flex flex-wrap gap-2">
              {categories.map(c => (
                <div key={c.id} className="flex items-center gap-1 bg-primary/10 text-primary px-3 py-1 rounded-full text-xs font-medium">
                  {c.name}
                  <button onClick={() => { setEditCatId(c.id); setEditCatName(c.name); setCatOpen(true); }} className="ml-1 hover:text-primary/70"><Edit className="h-3 w-3" /></button>
                  <button onClick={async () => {
                    if (!confirm(`Delete category "${c.name}"?`)) return;
                    await supabase.from("product_categories").delete().eq("id", c.id);
                    fetchCategories();
                    toast({ title: "Category deleted" });
                  }} className="hover:text-destructive"><X className="h-3 w-3" /></button>
                </div>
              ))}
              {categories.length === 0 && <p className="text-xs text-muted-foreground">No categories yet</p>}
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-col sm:flex-row gap-3 justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search products..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}>
            <DialogTrigger asChild>
              <Button className="bg-primary text-primary-foreground"><Plus className="h-4 w-4 mr-2" /> Add Product</Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto">
              <DialogHeader><DialogTitle>{editId ? "Edit" : "Add"} Product</DialogTitle></DialogHeader>
              <div className="space-y-3">
                {/* Image upload */}
                <div>
                  <Label>Product Image</Label>
                  <div
                    className="mt-1 border-2 border-dashed border-border rounded-lg p-4 flex flex-col items-center justify-center cursor-pointer hover:border-primary/50 transition-colors"
                    onClick={() => fileRef.current?.click()}
                  >
                    {imagePreview ? (
                      <img src={imagePreview} alt="Preview" className="h-32 w-32 object-contain rounded-md" />
                    ) : (
                      <div className="text-center text-muted-foreground">
                        <ImageIcon className="h-8 w-8 mx-auto mb-1" />
                        <p className="text-xs">Click to upload image</p>
                      </div>
                    )}
                  </div>
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
                </div>

                <div><Label>Product Name *</Label><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>

                <div>
                  <Label>Category *</Label>
                  <select className="w-full border border-input rounded-md px-3 py-2 bg-background text-foreground text-sm" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                    {categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div><Label>HSN Code</Label><Input value={form.hsn_code} onChange={e => setForm(f => ({ ...f, hsn_code: e.target.value }))} /></div>
                  <div><Label>Unit</Label><Input value={form.unit} onChange={e => setForm(f => ({ ...f, unit: e.target.value }))} /></div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div><Label>MRP (₹)</Label><Input type="number" value={form.mrp} onChange={e => setForm(f => ({ ...f, mrp: e.target.value }))} placeholder="Original price" /></div>
                  <div><Label>Discount Price (₹)</Label><Input type="number" value={form.discount_price} onChange={e => setForm(f => ({ ...f, discount_price: e.target.value }))} placeholder="Sale price" /></div>
                  <div><Label>Billing Price (₹) *</Label><Input type="number" value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))} /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>GST %</Label>
                    <select className="w-full border border-input rounded-md px-3 py-2 bg-background text-foreground text-sm" value={form.gst_percent} onChange={e => setForm(f => ({ ...f, gst_percent: e.target.value }))}>
                      {GST_RATES.map(r => <option key={r} value={r}>{r}%</option>)}
                    </select>
                  </div>
                </div>
                <div><Label>Description</Label><Input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Short product description" /></div>
                <Button onClick={handleSubmit} className="w-full bg-primary text-primary-foreground" disabled={uploading}>
                  {uploading ? "Saving..." : editId ? "Update Product" : "Add Product"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">Image</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>HSN</TableHead>
                    <TableHead>MRP</TableHead>
                    <TableHead>Discount</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>GST %</TableHead>
                    <TableHead>Unit</TableHead>
                    <TableHead className="w-24">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map(p => (
                    <TableRow key={p.id}>
                      <TableCell>
                        {p.image_url ? (
                          <img src={p.image_url} alt={p.name} className="h-10 w-10 rounded object-cover" />
                        ) : (
                          <div className="h-10 w-10 rounded bg-muted flex items-center justify-center">
                            <ImageIcon className="h-4 w-4 text-muted-foreground" />
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell><span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">{p.category}</span></TableCell>
                      <TableCell className="font-mono text-xs">{p.hsn_code}</TableCell>
                      <TableCell>{p.mrp ? `₹${Number(p.mrp).toFixed(0)}` : '-'}</TableCell>
                      <TableCell>{p.discount_price ? `₹${Number(p.discount_price).toFixed(0)}` : '-'}</TableCell>
                      <TableCell>₹{Number(p.price).toFixed(2)}</TableCell>
                      <TableCell>{p.gst_percent}%</TableCell>
                      <TableCell>{p.unit}</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(p)}><Edit className="h-4 w-4" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(p.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filtered.length === 0 && <TableRow><TableCell colSpan={10} className="text-center text-muted-foreground py-8">No products found</TableCell></TableRow>}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default BillingProducts;
