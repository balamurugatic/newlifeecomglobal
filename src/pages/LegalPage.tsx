import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import PublicShell from "@/components/legal/PublicShell";
import OfficerCard from "@/components/legal/OfficerCard";

const LegalPage = () => {
  const { slug } = useParams();
  const [page, setPage] = useState<any | null | undefined>(undefined);
  useEffect(() => {
    (supabase.from("legal_pages" as any) as any).select("*").eq("slug", slug).maybeSingle().then(({ data }: any) => setPage(data));
  }, [slug]);

  if (page === undefined) return <PublicShell title="Legal" description="Legal page" path={`/legal/${slug}`}><p className="text-muted-foreground">Loading...</p></PublicShell>;
  if (!page) return <PublicShell title="Not found" description="Legal page not found" path={`/legal/${slug}`}><p>Page not found. <Link to="/legal" className="text-primary">All policies</Link></p></PublicShell>;

  return (
    <PublicShell title={page.title} description={`${page.title} — NEWLIFE GLOBAL E-COMMERCE PRIVATE LIMITED`} path={`/legal/${slug}`}>
      <Link to="/legal" className="text-xs text-primary">← All policies</Link>
      <h1 className="font-display text-3xl font-bold mt-2 mb-1">{page.title}</h1>
      {page.published_content ? (
        <>
          <p className="text-xs text-muted-foreground mb-8">Version {page.published_version} · Published {new Date(page.published_at).toLocaleDateString()}</p>
          <div className="whitespace-pre-wrap text-sm leading-7 text-foreground/90">{page.published_content}</div>
        </>
      ) : (
        <p className="text-sm text-muted-foreground mt-6 border rounded-lg p-4">This document is pending legal review and will be published once approved.</p>
      )}
      {slug === "nodal-officer" && <div className="mt-8"><OfficerCard type="nodal" /></div>}
      {slug === "grievance-redressal" && <div className="mt-8 space-y-4"><OfficerCard type="grievance" /><Link to="/grievance" className="text-primary text-sm">Raise or track a complaint →</Link></div>}
    </PublicShell>
  );
};
export default LegalPage;
