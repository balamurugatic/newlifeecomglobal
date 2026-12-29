import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Upload, Trash2, Copy, Image, Film, FileText } from "lucide-react";

interface MediaFile {
  name: string;
  url: string;
  bucket: string;
  created_at?: string;
}

const buckets = [
  { id: "site-content", label: "Site Content", icon: FileText },
  { id: "gallery-images", label: "Gallery", icon: Image },
  { id: "product-images", label: "Products", icon: Image },
  { id: "testimonial-videos", label: "Videos", icon: Film },
  { id: "training-materials", label: "Training", icon: FileText },
];

const PRIVATE_BUCKETS = ["training-materials"];

const AdminMedia = () => {
  const [files, setFiles] = useState<Record<string, MediaFile[]>>({});
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [activeBucket, setActiveBucket] = useState("site-content");
  const { toast } = useToast();

  useEffect(() => { fetchAllFiles(); }, []);

  const fetchAllFiles = async () => {
    const allFiles: Record<string, MediaFile[]> = {};
    for (const bucket of buckets) {
      const { data } = await supabase.storage.from(bucket.id).list("", { limit: 100, sortBy: { column: "created_at", order: "desc" } });
      if (data) {
        const visible = data.filter(f => f.name !== ".emptyFolderPlaceholder");
        if (PRIVATE_BUCKETS.includes(bucket.id)) {
          // Private files have no public address: issue short-lived signed links instead.
          const { data: signed } = visible.length
            ? await supabase.storage.from(bucket.id).createSignedUrls(visible.map(f => f.name), 3600)
            : { data: [] };
          allFiles[bucket.id] = visible.map((f, i) => ({
            name: f.name, url: signed?.[i]?.signedUrl ?? "", bucket: bucket.id, created_at: f.created_at,
          }));
        } else {
          allFiles[bucket.id] = visible.map(f => {
            const { data: urlData } = supabase.storage.from(bucket.id).getPublicUrl(f.name);
            return { name: f.name, url: urlData.publicUrl, bucket: bucket.id, created_at: f.created_at };
          });
        }
      }
    }
    setFiles(allFiles);
    setLoading(false);
  };

  const uploadFile = async (file: File) => {
    setUploading(true);
    const path = `${Date.now()}-${file.name}`;
    const { error } = await supabase.storage.from(activeBucket).upload(path, file);
    if (error) { toast({ title: "Upload failed", description: error.message, variant: "destructive" }); }
    else { toast({ title: "Uploaded!" }); fetchAllFiles(); }
    setUploading(false);
  };

  const deleteFile = async (bucket: string, name: string) => {
    if (!confirm("Delete this file?")) return;
    await supabase.storage.from(bucket).remove([name]);
    fetchAllFiles();
    toast({ title: "Deleted" });
  };

  const copyUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    toast({ title: "URL copied!" });
  };

  const isImage = (name: string) => /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(name);

  if (loading) return <AdminLayout><div className="p-8">Loading...</div></AdminLayout>;

  return (
    <AdminLayout>
      <div className="p-6 md:p-8 max-w-6xl space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Media Library</h1>
          <p className="text-sm text-muted-foreground">Upload, manage, and reuse media across the website</p>
        </div>

        <Tabs value={activeBucket} onValueChange={setActiveBucket}>
          <TabsList className="flex-wrap">
            {buckets.map(b => (
              <TabsTrigger key={b.id} value={b.id} className="gap-1.5">
                <b.icon className="w-3 h-3" /> {b.label}
              </TabsTrigger>
            ))}
          </TabsList>

          {buckets.map(b => (
            <TabsContent key={b.id} value={b.id} className="space-y-4">
              <div className="flex items-center gap-3">
                <Input
                  type="file"
                  onChange={e => { if (e.target.files?.[0]) uploadFile(e.target.files[0]); }}
                  className="max-w-sm"
                />
                {uploading && <span className="text-sm text-muted-foreground">Uploading...</span>}
              </div>

              {(!files[b.id] || files[b.id].length === 0) ? (
                <Card><CardContent className="p-12 text-center text-muted-foreground"><p>No files in this bucket</p></CardContent></Card>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                  {files[b.id].map(file => (
                    <Card key={file.name} className="overflow-hidden group">
                      <div className="aspect-square bg-muted flex items-center justify-center overflow-hidden">
                        {isImage(file.name) ? (
                          <img src={file.url} alt={file.name} className="w-full h-full object-cover" />
                        ) : (
                          <FileText className="w-10 h-10 text-muted-foreground" />
                        )}
                      </div>
                      <CardContent className="p-2">
                        <p className="text-xs truncate" title={file.name}>{file.name}</p>
                        <div className="flex gap-1 mt-1">
                          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => copyUrl(file.url)}>
                            <Copy className="w-3 h-3" />
                          </Button>
                          <Button variant="ghost" size="sm" className="h-7 text-xs text-destructive" onClick={() => deleteFile(b.id, file.name)}>
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </AdminLayout>
  );
};

export default AdminMedia;
