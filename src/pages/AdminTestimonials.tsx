import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { Plus, Trash2, GripVertical, Edit, Video } from "lucide-react";

interface TestimonialVideo {
  id: string;
  name: string;
  city: string | null;
  review_text: string | null;
  video_url: string | null;
  video_type: string;
  thumbnail_url: string | null;
  sort_order: number;
}

const AdminTestimonials = () => {
  const [items, setItems] = useState<TestimonialVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState<TestimonialVideo | null>(null);
  const [form, setForm] = useState({ name: "", city: "", review_text: "", video_url: "", video_type: "youtube", thumbnail_url: "" });
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  useEffect(() => { fetchItems(); }, []);

  const fetchItems = async () => {
    const { data } = await supabase.from("testimonial_videos").select("*").order("sort_order");
    if (data) setItems(data as TestimonialVideo[]);
    setLoading(false);
  };

  const uploadVideo = async (file: File) => {
    setUploading(true);
    const path = `videos/${Date.now()}-${file.name}`;
    const { error } = await supabase.storage.from("testimonial-videos").upload(path, file);
    if (error) { toast({ title: "Upload failed", variant: "destructive" }); setUploading(false); return; }
    const { data: urlData } = supabase.storage.from("testimonial-videos").getPublicUrl(path);
    setForm(p => ({ ...p, video_url: urlData.publicUrl, video_type: "upload" }));
    setUploading(false);
  };

  const uploadThumbnail = async (file: File) => {
    const path = `thumbnails/${Date.now()}-${file.name}`;
    const { error } = await supabase.storage.from("testimonial-videos").upload(path, file);
    if (error) return;
    const { data: urlData } = supabase.storage.from("testimonial-videos").getPublicUrl(path);
    setForm(p => ({ ...p, thumbnail_url: urlData.publicUrl }));
  };

  const saveItem = async () => {
    if (!form.name) { toast({ title: "Name is required", variant: "destructive" }); return; }
    const payload = {
      name: form.name,
      city: form.city || null,
      review_text: form.review_text || null,
      video_url: form.video_url || null,
      video_type: form.video_type,
      thumbnail_url: form.thumbnail_url || null,
    };
    if (editItem) {
      await supabase.from("testimonial_videos").update(payload).eq("id", editItem.id);
    } else {
      const maxOrder = items.length > 0 ? Math.max(...items.map(i => i.sort_order)) + 1 : 0;
      await supabase.from("testimonial_videos").insert({ ...payload, sort_order: maxOrder, created_by: user?.id });
    }
    setDialogOpen(false);
    setEditItem(null);
    setForm({ name: "", city: "", review_text: "", video_url: "", video_type: "youtube", thumbnail_url: "" });
    fetchItems();
    toast({ title: editItem ? "Updated!" : "Testimonial added!" });
  };

  const deleteItem = async (id: string) => {
    if (!confirm("Delete this testimonial?")) return;
    await supabase.from("testimonial_videos").delete().eq("id", id);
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
    await Promise.all(newItems.map(item => supabase.from("testimonial_videos").update({ sort_order: item.sort_order }).eq("id", item.id)));
  };

  const openEdit = (item: TestimonialVideo) => {
    setEditItem(item);
    setForm({ name: item.name, city: item.city || "", review_text: item.review_text || "", video_url: item.video_url || "", video_type: item.video_type, thumbnail_url: item.thumbnail_url || "" });
    setDialogOpen(true);
  };

  const openNew = () => {
    setEditItem(null);
    setForm({ name: "", city: "", review_text: "", video_url: "", video_type: "youtube", thumbnail_url: "" });
    setDialogOpen(true);
  };

  const getYouTubeId = (url: string) => {
    const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|shorts\/))([^&?\s]+)/);
    return match ? match[1] : null;
  };

  if (loading) return <AdminLayout><div className="p-8">Loading...</div></AdminLayout>;

  return (
    <AdminLayout>
      <div className="p-6 md:p-8 max-w-5xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground">Testimonial Videos</h1>
            <p className="text-sm text-muted-foreground">Manage success stories with videos or YouTube links</p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={openNew} className="btn-gold"><Plus className="w-4 h-4 mr-1" /> Add Testimonial</Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>{editItem ? "Edit Testimonial" : "Add Testimonial"}</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Name</Label>
                    <Input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Person's name" />
                  </div>
                  <div className="space-y-2">
                    <Label>City</Label>
                    <Input value={form.city} onChange={e => setForm(p => ({ ...p, city: e.target.value }))} placeholder="City" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Review Text</Label>
                  <Textarea value={form.review_text} onChange={e => setForm(p => ({ ...p, review_text: e.target.value }))} rows={3} placeholder="Short review..." />
                </div>
                <div className="space-y-2">
                  <Label>Video Type</Label>
                  <Select value={form.video_type} onValueChange={v => setForm(p => ({ ...p, video_type: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="youtube">YouTube Link</SelectItem>
                      <SelectItem value="upload">Upload Video</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {form.video_type === "youtube" ? (
                  <div className="space-y-2">
                    <Label>YouTube URL</Label>
                    <Input value={form.video_url} onChange={e => setForm(p => ({ ...p, video_url: e.target.value }))} placeholder="https://youtube.com/watch?v=..." />
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Label>Upload Video</Label>
                    <Input type="file" accept="video/*" onChange={e => { if (e.target.files?.[0]) uploadVideo(e.target.files[0]); }} />
                  </div>
                )}
                <div className="space-y-2">
                  <Label>Thumbnail (optional)</Label>
                  <Input type="file" accept="image/*" onChange={e => { if (e.target.files?.[0]) uploadThumbnail(e.target.files[0]); }} />
                  {form.thumbnail_url && <img src={form.thumbnail_url} alt="Thumb" className="h-20 rounded" />}
                </div>
                <Button onClick={saveItem} disabled={uploading} className="w-full btn-gold">
                  {uploading ? "Uploading..." : editItem ? "Update" : "Add"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {items.length === 0 ? (
          <Card><CardContent className="p-12 text-center text-muted-foreground"><Video className="w-12 h-12 mx-auto mb-3 opacity-30" /><p>No testimonials yet. Click "Add Testimonial" to start.</p></CardContent></Card>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((item, index) => (
              <Card key={item.id} className="overflow-hidden">
                <div className="relative aspect-video bg-muted">
                  {item.video_type === "youtube" && item.video_url ? (
                    <img src={`https://img.youtube.com/vi/${getYouTubeId(item.video_url)}/hqdefault.jpg`} alt={item.name} className="w-full h-full object-cover" />
                  ) : item.thumbnail_url ? (
                    <img src={item.thumbnail_url} alt={item.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center"><Video className="w-10 h-10 text-muted-foreground" /></div>
                  )}
                </div>
                <CardContent className="p-4">
                  <h3 className="font-semibold text-sm">{item.name}</h3>
                  {item.city && <p className="text-xs text-muted-foreground">{item.city}</p>}
                  {item.review_text && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{item.review_text}</p>}
                  <div className="flex items-center gap-2 mt-3">
                    <Button variant="ghost" size="sm" onClick={() => moveItem(index, -1)} disabled={index === 0}>↑</Button>
                    <Button variant="ghost" size="sm" onClick={() => moveItem(index, 1)} disabled={index === items.length - 1}>↓</Button>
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

export default AdminTestimonials;
