import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import AdminLayout from "@/components/admin/AdminLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Video as VideoIcon, FileText, Bell } from "lucide-react";
import type { Tables, Enums } from "@/integrations/supabase/types";

const CATEGORIES: Enums<"training_category">[] = ["beginner", "product", "business", "leadership", "meeting"];

const AdminTraining = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [tab, setTab] = useState<"videos" | "materials" | "announcements">("videos");
  const [submitting, setSubmitting] = useState(false);

  // Video
  const [vTitle, setVTitle] = useState("");
  const [vDesc, setVDesc] = useState("");
  const [vCat, setVCat] = useState<Enums<"training_category">>("beginner");
  const [vUrl, setVUrl] = useState("");
  const [vDuration, setVDuration] = useState("");
  const [vFile, setVFile] = useState<File | null>(null);
  const [videos, setVideos] = useState<Tables<"training_videos">[]>([]);

  // Material
  const [mTitle, setMTitle] = useState("");
  const [mDesc, setMDesc] = useState("");
  const [mCat, setMCat] = useState<Enums<"training_category">>("beginner");
  const [mFile, setMFile] = useState<File | null>(null);
  const [materials, setMaterials] = useState<Tables<"training_materials">[]>([]);

  // Announcement
  const [aTitle, setATitle] = useState("");
  const [aContent, setAContent] = useState("");
  const [aType, setAType] = useState("general");
  const [announcements, setAnnouncements] = useState<Tables<"announcements">[]>([]);

  const loadData = () => {
    supabase.from("training_videos").select("*").order("created_at", { ascending: false }).then(({ data }) => setVideos(data || []));
    supabase.from("training_materials").select("*").order("created_at", { ascending: false }).then(({ data }) => setMaterials(data || []));
    supabase.from("announcements").select("*").order("created_at", { ascending: false }).then(({ data }) => setAnnouncements(data || []));
  };

  useEffect(() => { if (user) loadData(); }, [user]);

  const uploadVideo = async () => {
    if (!vTitle) return;
    setSubmitting(true);
    let storagePath: string | null = null;
    if (vFile) {
      const path = `${Date.now()}-${vFile.name}`;
      const { error } = await supabase.storage.from("training-videos").upload(path, vFile);
      if (error) { toast({ title: "Upload failed", description: error.message, variant: "destructive" }); setSubmitting(false); return; }
      storagePath = path;
    }
    const { error } = await supabase.from("training_videos").insert({
      title: vTitle, description: vDesc, category: vCat, video_url: vUrl || null,
      storage_path: storagePath, duration: vDuration || null, created_by: user!.id,
    });
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else { toast({ title: "Video added!" }); setVTitle(""); setVDesc(""); setVUrl(""); setVDuration(""); setVFile(null); loadData(); }
    setSubmitting(false);
  };

  const uploadMaterial = async () => {
    if (!mTitle || !mFile) return;
    setSubmitting(true);
    const path = `${Date.now()}-${mFile.name}`;
    const { error: upErr } = await supabase.storage.from("training-materials").upload(path, mFile);
    if (upErr) { toast({ title: "Upload failed", description: upErr.message, variant: "destructive" }); setSubmitting(false); return; }
    const fileType = mFile.name.split(".").pop()?.toLowerCase() || "pdf";
    const publicUrl = supabase.storage.from("training-materials").getPublicUrl(path).data.publicUrl;
    const { error } = await supabase.from("training_materials").insert({
      title: mTitle, description: mDesc, category: mCat, file_url: publicUrl, file_type: fileType,
      storage_path: path, created_by: user!.id,
    });
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else { toast({ title: "Material added!" }); setMTitle(""); setMDesc(""); setMFile(null); loadData(); }
    setSubmitting(false);
  };

  const addAnnouncement = async () => {
    if (!aTitle || !aContent) return;
    setSubmitting(true);
    const { error } = await supabase.from("announcements").insert({
      title: aTitle, content: aContent, type: aType, created_by: user!.id,
    });
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else { toast({ title: "Announcement posted!" }); setATitle(""); setAContent(""); loadData(); }
    setSubmitting(false);
  };

  const del = async (table: "training_videos" | "training_materials" | "announcements", id: string) => {
    await supabase.from(table).delete().eq("id", id);
    loadData();
  };

  const tabs = [
    { key: "videos" as const, icon: VideoIcon, label: "Videos" },
    { key: "materials" as const, icon: FileText, label: "Materials" },
    { key: "announcements" as const, icon: Bell, label: "Announcements" },
  ];

  return (
    <AdminLayout>
      <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Training Management</h1>
          <p className="text-sm text-muted-foreground">Manage videos, materials and announcements for the user training portal.</p>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all ${
                tab === t.key ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground hover:bg-secondary/80"
              }`}
            >
              <t.icon className="w-4 h-4" /> {t.label}
            </button>
          ))}
        </div>

        {tab === "videos" && (
          <div className="space-y-6">
            <Card>
              <CardContent className="p-6">
                <h2 className="font-display text-lg font-bold mb-4 flex items-center gap-2 text-foreground">
                  <Plus className="w-5 h-5" /> Upload Video
                </h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div><Label>Title *</Label><Input value={vTitle} onChange={(e) => setVTitle(e.target.value)} placeholder="Video title" /></div>
                  <div>
                    <Label>Category</Label>
                    <select value={vCat} onChange={(e) => setVCat(e.target.value as Enums<"training_category">)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm capitalize">
                      {CATEGORIES.map((c) => <option key={c} value={c} className="capitalize">{c}</option>)}
                    </select>
                  </div>
                  <div><Label>YouTube URL (optional)</Label><Input value={vUrl} onChange={(e) => setVUrl(e.target.value)} placeholder="https://youtube.com/..." /></div>
                  <div><Label>Duration</Label><Input value={vDuration} onChange={(e) => setVDuration(e.target.value)} placeholder="e.g. 15 min" /></div>
                  <div className="sm:col-span-2"><Label>Description</Label><Textarea value={vDesc} onChange={(e) => setVDesc(e.target.value)} placeholder="Short description" /></div>
                  <div><Label>Upload Video File (optional)</Label><Input type="file" accept="video/*" onChange={(e) => setVFile(e.target.files?.[0] || null)} /></div>
                </div>
                <Button onClick={uploadVideo} disabled={submitting || !vTitle} className="mt-4">
                  {submitting ? "Uploading..." : "Add Video"}
                </Button>
              </CardContent>
            </Card>

            <div className="space-y-2">
              {videos.map((v) => (
                <Card key={v.id}>
                  <CardContent className="p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <VideoIcon className="w-4 h-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-sm text-foreground truncate">{v.title}</h3>
                        <div className="flex items-center gap-2 mt-0.5">
                          <Badge variant="secondary" className="capitalize text-[10px]">{v.category}</Badge>
                          {v.duration && <span className="text-xs text-muted-foreground">{v.duration}</span>}
                        </div>
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => del("training_videos", v.id)}>
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
              {videos.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">No videos yet.</p>}
            </div>
          </div>
        )}

        {tab === "materials" && (
          <div className="space-y-6">
            <Card>
              <CardContent className="p-6">
                <h2 className="font-display text-lg font-bold mb-4 flex items-center gap-2 text-foreground">
                  <Plus className="w-5 h-5" /> Upload Material
                </h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div><Label>Title *</Label><Input value={mTitle} onChange={(e) => setMTitle(e.target.value)} placeholder="Material title" /></div>
                  <div>
                    <Label>Category</Label>
                    <select value={mCat} onChange={(e) => setMCat(e.target.value as Enums<"training_category">)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm capitalize">
                      {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="sm:col-span-2"><Label>Description</Label><Textarea value={mDesc} onChange={(e) => setMDesc(e.target.value)} placeholder="Short description" /></div>
                  <div><Label>Upload PDF / PPT *</Label><Input type="file" accept=".pdf,.ppt,.pptx,.doc,.docx" onChange={(e) => setMFile(e.target.files?.[0] || null)} /></div>
                </div>
                <Button onClick={uploadMaterial} disabled={submitting || !mTitle || !mFile} className="mt-4">
                  {submitting ? "Uploading..." : "Add Material"}
                </Button>
              </CardContent>
            </Card>

            <div className="space-y-2">
              {materials.map((m) => (
                <Card key={m.id}>
                  <CardContent className="p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <FileText className="w-4 h-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-sm text-foreground truncate">{m.title}</h3>
                        <span className="text-xs text-muted-foreground uppercase">{m.file_type} • {m.category}</span>
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => del("training_materials", m.id)}>
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
              {materials.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">No materials yet.</p>}
            </div>
          </div>
        )}

        {tab === "announcements" && (
          <div className="space-y-6">
            <Card>
              <CardContent className="p-6">
                <h2 className="font-display text-lg font-bold mb-4 flex items-center gap-2 text-foreground">
                  <Plus className="w-5 h-5" /> Post Announcement
                </h2>
                <div className="space-y-4">
                  <div><Label>Title *</Label><Input value={aTitle} onChange={(e) => setATitle(e.target.value)} placeholder="Announcement title" /></div>
                  <div>
                    <Label>Type</Label>
                    <select value={aType} onChange={(e) => setAType(e.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                      <option value="general">General</option>
                      <option value="meeting">Meeting Info</option>
                      <option value="event">Event Notice</option>
                    </select>
                  </div>
                  <div><Label>Content *</Label><Textarea value={aContent} onChange={(e) => setAContent(e.target.value)} placeholder="Announcement details" /></div>
                </div>
                <Button onClick={addAnnouncement} disabled={submitting || !aTitle || !aContent} className="mt-4">
                  {submitting ? "Posting..." : "Post Announcement"}
                </Button>
              </CardContent>
            </Card>

            <div className="space-y-2">
              {announcements.map((a) => (
                <Card key={a.id}>
                  <CardContent className="p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <Bell className="w-4 h-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-sm text-foreground truncate">{a.title}</h3>
                        <span className="text-xs text-muted-foreground capitalize">{a.type} • {new Date(a.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => del("announcements", a.id)}>
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
              {announcements.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">No announcements yet.</p>}
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminTraining;
