import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Download, FileText, Presentation } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import logo from "@/assets/logo.png";

const TrainingMaterials = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [materials, setMaterials] = useState<Tables<"training_materials">[]>([]);

  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!loading && !user) navigate("/training/login");
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!user) return;
    supabase.from("training_materials").select("*").order("created_at", { ascending: false })
      .then(async ({ data }) => {
        const list = data || [];
        setMaterials(list);
        // Bucket is private: issue short-lived signed links for signed-in readers.
        const entries = await Promise.all(list.filter((m) => m.storage_path).map(async (m) => {
          const { data: signed } = await supabase.storage.from("training-materials").createSignedUrl(m.storage_path!, 3600);
          return [m.id, signed?.signedUrl || ""] as const;
        }));
        setSignedUrls(Object.fromEntries(entries));
      });
  }, [user]);

  if (loading || !user) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;

  const getFileUrl = (m: Tables<"training_materials">) => {
    if (m.storage_path) {
      return signedUrls[m.id] || "#";
    }
    return m.file_url;
  };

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
          <span className="font-display font-bold">Study Materials</span>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6">
        {materials.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">
            <p className="text-lg">No materials uploaded yet.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {materials.map((m) => (
              <div key={m.id} className="glass-card p-5">
                <div className="flex items-start gap-3 mb-3">
                  {m.file_type === "pdf" ? (
                    <FileText className="w-8 h-8 text-red-500 flex-shrink-0" />
                  ) : (
                    <Presentation className="w-8 h-8 text-orange-500 flex-shrink-0" />
                  )}
                  <div>
                    <h3 className="font-semibold text-sm line-clamp-2">{m.title}</h3>
                    <span className="text-xs text-muted-foreground uppercase">{m.file_type} • {m.category}</span>
                  </div>
                </div>
                {m.description && <p className="text-muted-foreground text-xs mb-3 line-clamp-2">{m.description}</p>}
                <a href={getFileUrl(m)} target="_blank" rel="noopener noreferrer" download>
                  <Button size="sm" variant="outline" className="w-full rounded-full">
                    <Download className="w-4 h-4 mr-1" /> Download
                  </Button>
                </a>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default TrainingMaterials;
