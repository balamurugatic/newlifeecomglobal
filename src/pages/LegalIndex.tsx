import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import PublicShell from "@/components/legal/PublicShell";
import { FileText, MessageSquareWarning } from "lucide-react";

const LegalIndex = () => {
  const [pages, setPages] = useState<any[]>([]);
  useEffect(() => {
    (supabase.from("legal_pages" as any) as any).select("slug,title,published_version").order("sort_order").then(({ data }: any) => setPages(data || []));
  }, []);
  return (
    <PublicShell title="Legal & Policies" description="Policies, disclosures and grievance redressal for NEWLIFE GLOBAL E-COMMERCE PRIVATE LIMITED." path="/legal">
      <h1 className="font-display text-3xl font-bold mb-2">Legal & Policies</h1>
      <p className="text-sm text-muted-foreground mb-8">NEWLIFE GLOBAL E-COMMERCE PRIVATE LIMITED</p>
      <div className="grid sm:grid-cols-2 gap-3">
        {pages.map((p) => (
          <Link key={p.slug} to={`/legal/${p.slug}`} className="border rounded-lg p-4 flex items-center gap-3 hover:border-primary transition-colors">
            <FileText className="w-5 h-5 text-primary" />
            <div>
              <p className="font-medium text-sm">{p.title}</p>
              <p className="text-xs text-muted-foreground">{p.published_version ? `Version ${p.published_version}` : "Pending legal review"}</p>
            </div>
          </Link>
        ))}
        <Link to="/grievance" className="border rounded-lg p-4 flex items-center gap-3 hover:border-primary transition-colors bg-primary/5">
          <MessageSquareWarning className="w-5 h-5 text-primary" />
          <div><p className="font-medium text-sm">Raise or track a complaint</p><p className="text-xs text-muted-foreground">Grievance Redressal</p></div>
        </Link>
      </div>
    </PublicShell>
  );
};
export default LegalIndex;
