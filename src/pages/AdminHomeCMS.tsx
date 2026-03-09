import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Save, GripVertical, Eye, EyeOff, Upload } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

interface SectionData {
  id: string;
  page: string;
  section: string;
  content: any;
  sort_order: number;
}

const sectionLabels: Record<string, string> = {
  hero: "Hero Banner",
  about: "About Section",
  products: "Products Section",
  opportunity: "Business Opportunity",
  join_form: "Join Form",
  training_gallery: "Training & Recognition",
  testimonial_videos: "Testimonial Videos",
  testimonials: "Text Testimonials",
  certificates: "Certificates & Awards",
  contact: "Contact Section",
};

const AdminHomeCMS = () => {
  const [sections, setSections] = useState<SectionData[]>([]);
  const [heroData, setHeroData] = useState({ title: "", subtitle: "", slogan: "", banner_url: "", join_link: "#join", shop_link: "/catalogue" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  useEffect(() => {
    fetchSections();
  }, []);

  const fetchSections = async () => {
    const { data } = await supabase
      .from("site_content")
      .select("*")
      .eq("page", "home")
      .order("sort_order");
    if (data) {
      setSections(data as SectionData[]);
      const hero = data.find((s: any) => s.section === "hero");
      if (hero) setHeroData(hero.content as any);
    }
    setLoading(false);
  };

  const toggleSection = async (sectionName: string, visible: boolean) => {
    const section = sections.find(s => s.section === sectionName);
    if (!section) return;
    const newContent = { ...section.content, visible };
    await supabase.from("site_content").update({ content: newContent, updated_by: user?.id }).eq("id", section.id);
    setSections(prev => prev.map(s => s.id === section.id ? { ...s, content: newContent } : s));
    toast({ title: `${sectionLabels[sectionName]} ${visible ? "shown" : "hidden"}` });
  };

  const saveHero = async () => {
    setSaving(true);
    const section = sections.find(s => s.section === "hero");
    if (section) {
      await supabase.from("site_content").update({ content: heroData, updated_by: user?.id }).eq("id", section.id);
      toast({ title: "Hero section saved!" });
    }
    setSaving(false);
  };

  const uploadBanner = async (file: File) => {
    const path = `banners/${Date.now()}-${file.name}`;
    const { error } = await supabase.storage.from("site-content").upload(path, file);
    if (error) { toast({ title: "Upload failed", variant: "destructive" }); return; }
    const { data: urlData } = supabase.storage.from("site-content").getPublicUrl(path);
    setHeroData(prev => ({ ...prev, banner_url: urlData.publicUrl }));
  };

  const saveSectionTitle = async (sectionName: string, field: string, value: string) => {
    const section = sections.find(s => s.section === sectionName);
    if (!section) return;
    const newContent = { ...section.content, [field]: value };
    await supabase.from("site_content").update({ content: newContent, updated_by: user?.id }).eq("id", section.id);
    setSections(prev => prev.map(s => s.id === section.id ? { ...s, content: newContent } : s));
  };

  if (loading) return <AdminLayout><div className="p-8">Loading...</div></AdminLayout>;

  return (
    <AdminLayout>
      <div className="p-6 md:p-8 max-w-4xl space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Home Page Editor</h1>
          <p className="text-sm text-muted-foreground">Edit hero content and toggle sections visibility</p>
        </div>

        {/* Hero Editor */}
        <Card>
          <CardHeader><CardTitle className="text-lg">Hero Banner</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Title</Label>
              <Input value={heroData.title} onChange={e => setHeroData(p => ({ ...p, title: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Subtitle</Label>
              <Input value={heroData.subtitle} onChange={e => setHeroData(p => ({ ...p, subtitle: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Slogan</Label>
              <Input value={heroData.slogan} onChange={e => setHeroData(p => ({ ...p, slogan: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Join Now Link</Label>
                <Input value={heroData.join_link} onChange={e => setHeroData(p => ({ ...p, join_link: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Shop Now Link</Label>
                <Input value={heroData.shop_link} onChange={e => setHeroData(p => ({ ...p, shop_link: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Banner Image</Label>
              <div className="flex items-center gap-3">
                <Input
                  type="file"
                  accept="image/*"
                  onChange={e => { if (e.target.files?.[0]) uploadBanner(e.target.files[0]); }}
                />
                {heroData.banner_url && (
                  <img src={heroData.banner_url} alt="Banner" className="h-16 rounded-md object-cover" />
                )}
              </div>
            </div>
            <Button onClick={saveHero} disabled={saving} className="btn-gold">
              <Save className="w-4 h-4 mr-1" /> {saving ? "Saving..." : "Save Hero"}
            </Button>
          </CardContent>
        </Card>

        {/* Section titles for gallery and testimonials */}
        {sections.filter(s => ["training_gallery", "testimonial_videos"].includes(s.section)).map(section => (
          <Card key={section.id}>
            <CardHeader><CardTitle className="text-lg">{sectionLabels[section.section]} Settings</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Section Title</Label>
                <Input
                  value={section.content.title || ""}
                  onChange={e => {
                    const val = e.target.value;
                    setSections(prev => prev.map(s => s.id === section.id ? { ...s, content: { ...s.content, title: val } } : s));
                  }}
                  onBlur={e => saveSectionTitle(section.section, "title", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Subtitle</Label>
                <Input
                  value={section.content.subtitle || ""}
                  onChange={e => {
                    const val = e.target.value;
                    setSections(prev => prev.map(s => s.id === section.id ? { ...s, content: { ...s.content, subtitle: val } } : s));
                  }}
                  onBlur={e => saveSectionTitle(section.section, "subtitle", e.target.value)}
                />
              </div>
            </CardContent>
          </Card>
        ))}

        {/* Section Visibility */}
        <Card>
          <CardHeader><CardTitle className="text-lg">Sections Visibility & Order</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {sections.filter(s => s.section !== "hero").map(section => (
                <div key={section.id} className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/20">
                  <div className="flex items-center gap-3">
                    <GripVertical className="w-4 h-4 text-muted-foreground" />
                    <span className="font-medium text-sm">{sectionLabels[section.section] || section.section}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {section.content.visible !== undefined ? (
                      <>
                        {section.content.visible ? <Eye className="w-4 h-4 text-primary" /> : <EyeOff className="w-4 h-4 text-muted-foreground" />}
                        <Switch
                          checked={section.content.visible}
                          onCheckedChange={v => toggleSection(section.section, v)}
                        />
                      </>
                    ) : (
                      <span className="text-xs text-muted-foreground">Always visible</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
};

export default AdminHomeCMS;
