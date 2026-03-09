import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { Plus, Trash2, GripVertical, Edit, Image as ImageIcon } from "lucide-react";

interface GalleryItem {
  id: string;
  title: string;
  description: string | null;
  image_url: string;
  sort_order: number;
}

const AdminGallery = () => {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState<GalleryItem | null>(null);
  const [form, setForm] = useState({ title: "", description: "", image_url: "" });
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  useEffect(() => { fetchItems(); }, []);

  const fetchItems = async () => {
    const { data } = await supabase.from("gallery_items").select("*").order("sort_order");
    if (data) setItems(data as GalleryItem[]);
    setLoading(false);
  };

  const uploadImage = async (file: File) => {
    setUploading(true);
    const path = `gallery/${Date.now()}-${file.name}`;
    const { error } = await supabase.storage.from("gallery-images").upload(path, file);
    if (error) { toast({ title: "Upload failed", variant: "destructive" }); setUploading(false); return; }
    const { data: urlData } = supabase.storage.from("gallery-images").getPublicUrl(path);
    setForm(p => ({ ...p, image_url: urlData.publicUrl }));
    setUploading(false);
  };

  const saveItem = async () => {
    if (!form.title || !form.image_url) { toast({ title: "Title and image required", variant: "destructive" }); return; }
    if (editItem) {
      await supabase.from("gallery_items").update({ title: form.title, description: form.description || null, image_url: form.image_url }).eq("id", editItem.id);
    } else {
      const maxOrder = items.length > 0 ? Math.max(...items.map(i => i.sort_order)) + 1 : 0;
      await supabase.from("gallery_items").insert({ title: form.title, description: form.description || null, image_url: form.image_url, sort_order: maxOrder, created_by: user?.id });
    }
    setDialogOpen(false);
    setEditItem(null);
    setForm({ title: "", description: "", image_url: "" });
    fetchItems();
    toast({ title: editItem ? "Updated!" : "Image added!" });
  };

  const deleteItem = async (id: string) => {
    if (!confirm("Delete this image?")) return;
    await supabase.from("gallery_items").delete().eq("id", id);
    fetchItems();
    toast({ title: "Deleted" });
  };

  const moveItem = async (index: number, direction: -1 | 1) => {
    const newItems = [...items];
    const swapIndex = index + direction;
    if (swapIndex < 0 || swapIndex >= newItems.length) return;
    [newItems[index], newItems[swapIndex]] = [newItems[swapIndex], newItems[index]];
    newItems.forEach((item, i) => { item.sort_order = i; });
    setItems(newItems);
    await Promise.all(newItems.map(item => supabase.from("gallery_items").update({ sort_order: item.sort_order }).eq("id", item.id)));
  };

  const openEdit = (item: GalleryItem) => {
    setEditItem(item);
    setForm({ title: item.title, description: item.description || "", image_url: item.image_url });
    setDialogOpen(true);
  };

  const openNew = () => {
    setEditItem(null);
    setForm({ title: "", description: "", image_url: "" });
    setDialogOpen(true);
  };

  if (loading) return <AdminLayout><div className="p-8">Loading...</div></AdminLayout>;

  return (
    <AdminLayout>
      <div className="p-6 md:p-8 max-w-5xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground">Training & Recognition Gallery</h1>
            <p className="text-sm text-muted-foreground">Manage gallery images with titles and descriptions</p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={openNew} className="btn-gold"><Plus className="w-4 h-4 mr-1" /> Add Image</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editItem ? "Edit Image" : "Add Image"}</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Title</Label>
                  <Input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} placeholder="e.g. Leadership Training 2025" />
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} placeholder="Brief description..." rows={3} />
                </div>
                <div className="space-y-2">
                  <Label>Image</Label>
                  <Input type="file" accept="image/*" onChange={e => { if (e.target.files?.[0]) uploadImage(e.target.files[0]); }} />
                  {form.image_url && <img src={form.image_url} alt="Preview" className="h-32 rounded-md object-cover" />}
                </div>
                <Button onClick={saveItem} disabled={uploading} className="w-full btn-gold">
                  {uploading ? "Uploading..." : editItem ? "Update" : "Add"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {items.length === 0 ? (
          <Card><CardContent className="p-12 text-center text-muted-foreground"><ImageIcon className="w-12 h-12 mx-auto mb-3 opacity-30" /><p>No gallery images yet. Click "Add Image" to get started.</p></CardContent></Card>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((item, index) => (
              <Card key={item.id} className="overflow-hidden">
                <div className="relative aspect-video">
                  <img src={item.image_url} alt={item.title} className="w-full h-full object-cover" />
                </div>
                <CardContent className="p-4">
                  <h3 className="font-semibold text-sm">{item.title}</h3>
                  {item.description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{item.description}</p>}
                  <div className="flex items-center gap-2 mt-3">
                    <Button variant="ghost" size="sm" onClick={() => moveItem(index, -1)} disabled={index === 0}><GripVertical className="w-3 h-3" /> ↑</Button>
                    <Button variant="ghost" size="sm" onClick={() => moveItem(index, 1)} disabled={index === items.length - 1}><GripVertical className="w-3 h-3" /> ↓</Button>
                    <div className="flex-1" />
                    <Button variant="ghost" size="sm" onClick={() => openEdit(item)}><Edit className="w-3 h-3" /></Button>
                    <Button variant="ghost" size="sm" className="text-destructive" onClick={() => deleteItem(item.id)}><Trash2 className="w-3 h-3" /></Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminGallery;
