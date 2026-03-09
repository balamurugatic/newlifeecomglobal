import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import RichTextEditor from "@/components/admin/RichTextEditor";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { Save } from "lucide-react";

interface PageContent {
  id: string;
  page: string;
  section: string;
  content: { title: string; body: string };
}

const pages = [
  { key: "about", label: "About" },
  { key: "opportunity", label: "Opportunity" },
  { key: "join", label: "Join Us" },
  { key: "certificates", label: "Certificates" },
  { key: "contact", label: "Contact" },
];

const AdminPageEditor = () => {
  const [pageData, setPageData] = useState<Record<string, PageContent>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const { toast } = useToast();
  const { user } = useAuth();

  useEffect(() => {
    const fetchPages = async () => {
      const { data } = await supabase
        .from("site_content")
        .select("*")
        .in("page", pages.map(p => p.key))
        .eq("section", "main");
      if (data) {
        const mapped: Record<string, PageContent> = {};
        data.forEach((d: any) => { mapped[d.page] = d; });
        setPageData(mapped);
      }
      setLoading(false);
    };
    fetchPages();
  }, []);

  const savePage = async (pageKey: string) => {
    setSaving(pageKey);
    const pd = pageData[pageKey];
    if (pd) {
      await supabase.from("site_content").update({ content: pd.content, updated_by: user?.id }).eq("id", pd.id);
      toast({ title: `${pageKey} page saved!` });
    }
    setSaving(null);
  };

  const updateField = (pageKey: string, field: "title" | "body", value: string) => {
    setPageData(prev => ({
      ...prev,
      [pageKey]: { ...prev[pageKey], content: { ...prev[pageKey]?.content, [field]: value } },
    }));
  };

  if (loading) return <AdminLayout><div className="p-8">Loading...</div></AdminLayout>;

  return (
    <AdminLayout>
      <div className="p-6 md:p-8 max-w-4xl space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Page Editor</h1>
          <p className="text-sm text-muted-foreground">Edit content for About, Opportunity, Join, Certificates, and Contact pages</p>
        </div>

        <Tabs defaultValue="about">
          <TabsList className="flex-wrap">
            {pages.map(p => (
              <TabsTrigger key={p.key} value={p.key}>{p.label}</TabsTrigger>
            ))}
          </TabsList>

          {pages.map(p => (
            <TabsContent key={p.key} value={p.key}>
              <Card>
                <CardHeader><CardTitle>{p.label} Page</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Page Title</Label>
                    <Input
                      value={pageData[p.key]?.content?.title || ""}
                      onChange={e => updateField(p.key, "title", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Content</Label>
                    <RichTextEditor
                      content={pageData[p.key]?.content?.body || ""}
                      onChange={html => updateField(p.key, "body", html)}
                    />
                  </div>
                  <Button onClick={() => savePage(p.key)} disabled={saving === p.key} className="btn-gold">
                    <Save className="w-4 h-4 mr-1" /> {saving === p.key ? "Saving..." : "Save"}
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </AdminLayout>
  );
};

export default AdminPageEditor;
