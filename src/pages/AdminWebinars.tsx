import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Plus, Users, Trash2, Edit, ExternalLink } from "lucide-react";

const CATEGORIES = [
  "Business Opportunity", "Entrepreneurship Training", "Leadership Training",
  "Digital Marketing Training", "Product Training", "Success Story Webinar", "Team Building Webinar",
];

interface Webinar {
  id: string;
  title: string;
  description: string | null;
  category: string;
  speaker: string | null;
  banner_url: string | null;
  meeting_link: string | null;
  scheduled_at: string;
  duration_minutes: number;
  status: string;
  replay_url: string | null;
  is_published: boolean;
}

const empty = {
  title: "", description: "", category: "Business Opportunity", speaker: "",
  banner_url: "", meeting_link: "", scheduled_at: "", duration_minutes: 60,
  status: "scheduled", replay_url: "", is_published: true,
};

const AdminWebinars = () => {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [items, setItems] = useState<Webinar[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Webinar | null>(null);
  const [form, setForm] = useState<typeof empty>(empty);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) navigate("/admin/login");
  }, [user, isAdmin, loading, navigate]);

  const load = async () => {
    const { data } = await supabase.from("webinars").select("*").order("scheduled_at", { ascending: false });
    const list = (data as Webinar[]) || [];
    setItems(list);
    // counts
    const ids = list.map(w => w.id);
    if (ids.length) {
      const { data: regs } = await supabase.from("webinar_registrations").select("webinar_id").in("webinar_id", ids);
      const c: Record<string, number> = {};
      (regs || []).forEach((r: any) => { c[r.webinar_id] = (c[r.webinar_id] || 0) + 1; });
      setCounts(c);
    }
  };

  useEffect(() => { if (user && isAdmin) load(); }, [user, isAdmin]);

  const openNew = () => { setEditing(null); setForm(empty); setOpen(true); };
  const openEdit = (w: Webinar) => {
    setEditing(w);
    setForm({
      title: w.title, description: w.description || "", category: w.category, speaker: w.speaker || "",
      banner_url: w.banner_url || "", meeting_link: w.meeting_link || "",
      scheduled_at: new Date(w.scheduled_at).toISOString().slice(0, 16),
      duration_minutes: w.duration_minutes, status: w.status,
      replay_url: w.replay_url || "", is_published: w.is_published,
    });
    setOpen(true);
  };

  const save = async () => {
    if (!form.title.trim() || !form.scheduled_at) {
      toast({ title: "Title & date are required", variant: "destructive" });
      return;
    }
    setSaving(true);
    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      category: form.category,
      speaker: form.speaker.trim() || null,
      banner_url: form.banner_url.trim() || null,
      meeting_link: form.meeting_link.trim() || null,
      scheduled_at: new Date(form.scheduled_at).toISOString(),
      duration_minutes: Number(form.duration_minutes) || 60,
      status: form.status,
      replay_url: form.replay_url.trim() || null,
      is_published: form.is_published,
      created_by: user?.id,
    };
    const { error } = editing
      ? await supabase.from("webinars").update(payload).eq("id", editing.id)
      : await supabase.from("webinars").insert(payload);
    setSaving(false);
    if (error) { toast({ title: "Save failed", description: error.message, variant: "destructive" }); return; }
    toast({ title: editing ? "Webinar updated" : "Webinar created" });
    setOpen(false);
    load();
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this webinar and all its registrations?")) return;
    const { error } = await supabase.from("webinars").delete().eq("id", id);
    if (error) { toast({ title: "Delete failed", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Deleted" });
    load();
  };

  if (loading || !user || !isAdmin) return <div className="min-h-screen flex items-center justify-center"><p>Loading…</p></div>;

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/admin"><Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4" /></Button></Link>
            <h1 className="font-display text-lg font-bold">Webinar Management</h1>
          </div>
          <Button onClick={openNew} className="btn-gold rounded-full"><Plus className="w-4 h-4 mr-1" /> New Webinar</Button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8 space-y-4">
        {items.length === 0 ? (
          <Card><CardContent className="p-12 text-center text-muted-foreground">No webinars yet. Create your first one.</CardContent></Card>
        ) : items.map(w => (
          <Card key={w.id}>
            <CardContent className="p-5 flex flex-col md:flex-row md:items-center gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="secondary">{w.category}</Badge>
                  <Badge variant={w.status === "completed" ? "outline" : w.status === "live" ? "default" : "secondary"}>{w.status}</Badge>
                  {!w.is_published && <Badge variant="destructive">Hidden</Badge>}
                </div>
                <h3 className="font-display font-bold text-foreground mt-2">{w.title}</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {new Date(w.scheduled_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} · {w.duration_minutes} min
                  {w.speaker && ` · ${w.speaker}`}
                </p>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Users className="w-4 h-4" /> {counts[w.id] || 0} registered
              </div>
              <div className="flex items-center gap-2">
                {w.meeting_link && <a href={w.meeting_link} target="_blank" rel="noopener noreferrer"><Button size="sm" variant="outline"><ExternalLink className="w-4 h-4" /></Button></a>}
                <Button size="sm" variant="outline" onClick={() => openEdit(w)}><Edit className="w-4 h-4" /></Button>
                <Button size="sm" variant="destructive" onClick={() => remove(w.id)}><Trash2 className="w-4 h-4" /></Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? "Edit Webinar" : "Create Webinar"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5"><Label>Title *</Label><Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Description</Label><Textarea rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></div>
            <div className="grid md:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="space-y-1.5"><Label>Speaker</Label><Input value={form.speaker} onChange={e => setForm({ ...form, speaker: e.target.value })} /></div>
            </div>
            <div className="grid md:grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Date & Time *</Label><Input type="datetime-local" value={form.scheduled_at} onChange={e => setForm({ ...form, scheduled_at: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>Duration (minutes)</Label><Input type="number" min={5} value={form.duration_minutes} onChange={e => setForm({ ...form, duration_minutes: Number(e.target.value) })} /></div>
            </div>
            <div className="space-y-1.5"><Label>Meeting Link (Zoom / Google Meet)</Label><Input value={form.meeting_link} onChange={e => setForm({ ...form, meeting_link: e.target.value })} placeholder="https://…" /></div>
            <div className="space-y-1.5"><Label>Banner Image URL</Label><Input value={form.banner_url} onChange={e => setForm({ ...form, banner_url: e.target.value })} placeholder="https://…" /></div>
            <div className="grid md:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Status</Label>
                <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                  <option value="scheduled">Scheduled</option>
                  <option value="live">Live now</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <div className="space-y-1.5"><Label>Replay URL (after completion)</Label><Input value={form.replay_url} onChange={e => setForm({ ...form, replay_url: e.target.value })} /></div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.is_published} onChange={e => setForm({ ...form, is_published: e.target.checked })} />
              Published (visible on public page)
            </label>
            <Button onClick={save} disabled={saving} className="w-full btn-gold rounded-full">{saving ? "Saving…" : "Save Webinar"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminWebinars;
