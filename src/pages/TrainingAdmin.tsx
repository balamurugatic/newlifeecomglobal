import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Plus, Trash2, Video, FileText, Bell, Users } from "lucide-react";
import type { Tables, Enums } from "@/integrations/supabase/types";
import logo from "@/assets/logo.png";

const CATEGORIES: Enums<"training_category">[] = ["beginner", "product", "business", "leadership", "meeting"];

const TrainingAdmin = () => {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [tab, setTab] = useState<"videos" | "materials" | "announcements" | "users">("videos");

  // Video form
  const [vTitle, setVTitle] = useState("");
  const [vDesc, setVDesc] = useState("");
  const [vCat, setVCat] = useState<Enums<"training_category">>("beginner");
  const [vUrl, setVUrl] = useState("");
  const [vDuration, setVDuration] = useState("");
  const [vFile, setVFile] = useState<File | null>(null);
  const [videos, setVideos] = useState<Tables<"training_videos">[]>([]);

  // Material form
  const [mTitle, setMTitle] = useState("");
  const [mDesc, setMDesc] = useState("");
  const [mCat, setMCat] = useState<Enums<"training_category">>("beginner");
  const [mFile, setMFile] = useState<File | null>(null);
  const [materials, setMaterials] = useState<Tables<"training_materials">[]>([]);

  // Announcement form
  const [aTitle, setATitle] = useState("");
  const [aContent, setAContent] = useState("");
  const [aType, setAType] = useState("general");
  const [announcements, setAnnouncements] = useState<Tables<"announcements">[]>([]);

  // User form
  const [uName, setUName] = useState("");
  const [uEmail, setUEmail] = useState("");
  const [uPassword, setUPassword] = useState("");

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) navigate("/training/dashboard");
  }, [user, isAdmin, loading, navigate]);

  const loadData = () => {
    supabase.from("training_videos").select("*").order("created_at", { ascending: false }).then(({ data }) => setVideos(data || []));
    supabase.from("training_materials").select("*").order("created_at", { ascending: false }).then(({ data }) => setMaterials(data || []));
    supabase.from("announcements").select("*").order("created_at", { ascending: false }).then(({ data }) => setAnnouncements(data || []));
  };

  useEffect(() => {
    if (user && isAdmin) loadData();
  }, [user, isAdmin]);

  const uploadVideo = async () => {
    if (!vTitle) return;
    setSubmitting(true);
    let storagePath = null;
    if (vFile) {
      const path = `${Date.now()}-${vFile.name}`;
      const { error } = await supabase.storage.from("training-videos").upload(path, vFile);
      if (error) { toast({ title: "Upload failed", description: error.message, variant: "destructive" }); setSubmitting(false); return; }
      storagePath = path;
    }
    const { error } = await supabase.from("training_videos").insert({
      title: vTitle, description: vDesc, category: vCat, video_url: vUrl || null, storage_path: storagePath, duration: vDuration || null, created_by: user!.id,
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
      title: mTitle, description: mDesc, category: mCat, file_url: publicUrl, file_type: fileType, storage_path: path, created_by: user!.id,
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

  const addUser = async () => {
    if (!uEmail || !uPassword || !uName) return;
    setSubmitting(true);
    // Use edge function or admin API — for now we use signUp
    const { error } = await supabase.auth.signUp({
      email: uEmail,
      password: uPassword,
      options: { data: { full_name: uName } },
    });
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else { toast({ title: "User created! They can now login." }); setUName(""); setUEmail(""); setUPassword(""); }
    setSubmitting(false);
  };

  const deleteVideo = async (id: string) => {
    await supabase.from("training_videos").delete().eq("id", id);
    loadData();
  };

  const deleteMaterial = async (id: string) => {
    await supabase.from("training_materials").delete().eq("id", id);
    loadData();
  };

  const deleteAnnouncement = async (id: string) => {
    await supabase.from("announcements").delete().eq("id", id);
    loadData();
  };

  if (loading || !user || !isAdmin) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;

  const tabs = [
    { key: "videos" as const, icon: Video, label: "Videos" },
    { key: "materials" as const, icon: FileText, label: "Materials" },
    { key: "announcements" as const, icon: Bell, label: "Announcements" },
    { key: "users" as const, icon: Users, label: "Add Users" },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-primary text-primary-foreground py-3 px-6 shadow-lg sticky top-0 z-50">
        <div className="max-w-6xl mx-auto flex items-center gap-4">
          <Link to="/training/dashboard">
            <Button variant="ghost" size="icon" className="text-primary-foreground hover:bg-primary-foreground/10">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <img src={logo} alt="NEWLIFE" className="h-8 w-auto brightness-200" />
          <span className="font-display font-bold">Admin Panel</span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-6">
        {/* Tab Navigation */}
        <div className="flex gap-2 overflow-x-auto pb-4 mb-6">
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

        {/* Videos Tab */}
        {tab === "videos" && (
          <div className="space-y-6">
            <div className="glass-card p-6">
              <h2 className="font-display text-lg font-bold mb-4 flex items-center gap-2"><Plus className="w-5 h-5" /> Upload Video</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div><Label>Title *</Label><Input value={vTitle} onChange={(e) => setVTitle(e.target.value)} placeholder="Video title" /></div>
                <div>
                  <Label>Category</Label>
                  <select value={vCat} onChange={(e) => setVCat(e.target.value as any)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                    {CATEGORIES.map((c) => <option key={c} value={c} className="capitalize">{c}</option>)}
                  </select>
                </div>
                <div><Label>YouTube URL (optional)</Label><Input value={vUrl} onChange={(e) => setVUrl(e.target.value)} placeholder="https://youtube.com/..." /></div>
                <div><Label>Duration</Label><Input value={vDuration} onChange={(e) => setVDuration(e.target.value)} placeholder="e.g. 15 min" /></div>
                <div className="sm:col-span-2"><Label>Description</Label><Textarea value={vDesc} onChange={(e) => setVDesc(e.target.value)} placeholder="Short description" /></div>
                <div><Label>Upload Video File (optional)</Label><Input type="file" accept="video/*" onChange={(e) => setVFile(e.target.files?.[0] || null)} /></div>
              </div>
              <Button onClick={uploadVideo} disabled={submitting || !vTitle} className="mt-4 btn-gold rounded-full">
                {submitting ? "Uploading..." : "Add Video"}
              </Button>
            </div>
            <div className="space-y-3">
              {videos.map((v) => (
                <div key={v.id} className="glass-card p-4 flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-sm">{v.title}</h3>
                    <span className="text-xs text-muted-foreground capitalize">{v.category} {v.duration && `• ${v.duration}`}</span>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => deleteVideo(v.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Materials Tab */}
        {tab === "materials" && (
          <div className="space-y-6">
            <div className="glass-card p-6">
              <h2 className="font-display text-lg font-bold mb-4 flex items-center gap-2"><Plus className="w-5 h-5" /> Upload Material</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div><Label>Title *</Label><Input value={mTitle} onChange={(e) => setMTitle(e.target.value)} placeholder="Material title" /></div>
                <div>
                  <Label>Category</Label>
                  <select value={mCat} onChange={(e) => setMCat(e.target.value as any)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-2"><Label>Description</Label><Textarea value={mDesc} onChange={(e) => setMDesc(e.target.value)} placeholder="Short description" /></div>
                <div><Label>Upload PDF / PPT *</Label><Input type="file" accept=".pdf,.ppt,.pptx,.doc,.docx" onChange={(e) => setMFile(e.target.files?.[0] || null)} /></div>
              </div>
              <Button onClick={uploadMaterial} disabled={submitting || !mTitle || !mFile} className="mt-4 btn-gold rounded-full">
                {submitting ? "Uploading..." : "Add Material"}
              </Button>
            </div>
            <div className="space-y-3">
              {materials.map((m) => (
                <div key={m.id} className="glass-card p-4 flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-sm">{m.title}</h3>
                    <span className="text-xs text-muted-foreground uppercase">{m.file_type} • {m.category}</span>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => deleteMaterial(m.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Announcements Tab */}
        {tab === "announcements" && (
          <div className="space-y-6">
            <div className="glass-card p-6">
              <h2 className="font-display text-lg font-bold mb-4 flex items-center gap-2"><Plus className="w-5 h-5" /> Post Announcement</h2>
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
              <Button onClick={addAnnouncement} disabled={submitting || !aTitle || !aContent} className="mt-4 btn-gold rounded-full">
                {submitting ? "Posting..." : "Post Announcement"}
              </Button>
            </div>
            <div className="space-y-3">
              {announcements.map((a) => (
                <div key={a.id} className="glass-card p-4 flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-sm">{a.title}</h3>
                    <span className="text-xs text-muted-foreground capitalize">{a.type} • {new Date(a.created_at).toLocaleDateString()}</span>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => deleteAnnouncement(a.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Users Tab */}
        {tab === "users" && (
          <div className="glass-card p-6">
            <h2 className="font-display text-lg font-bold mb-4 flex items-center gap-2"><Plus className="w-5 h-5" /> Add New User</h2>
            <div className="space-y-4 max-w-md">
              <div><Label>Full Name *</Label><Input value={uName} onChange={(e) => setUName(e.target.value)} placeholder="User's full name" /></div>
              <div><Label>Email *</Label><Input type="email" value={uEmail} onChange={(e) => setUEmail(e.target.value)} placeholder="user@example.com" /></div>
              <div><Label>Password *</Label><Input type="password" value={uPassword} onChange={(e) => setUPassword(e.target.value)} placeholder="Set a password" /></div>
            </div>
            <Button onClick={addUser} disabled={submitting || !uName || !uEmail || !uPassword} className="mt-4 btn-gold rounded-full">
              {submitting ? "Creating..." : "Create User"}
            </Button>
            <p className="text-xs text-muted-foreground mt-3">New users will be assigned the "user" role by default.</p>
          </div>
        )}
      </main>
    </div>
  );
};

export default TrainingAdmin;
