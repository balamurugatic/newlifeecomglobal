import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Scale, FileText, ExternalLink } from "lucide-react";
import { VERSION_STATUS, findBannedPhrases, LEGAL_DISCLAIMER } from "@/lib/legal";

type Page = { id: string; slug: string; title: string; published_version: number | null; published_at: string | null };
type Version = {
  id: string; page_id: string; version: number; content: string; status: string; change_note: string | null;
  approved_by: string | null; approved_at: string | null; published_at: string | null; created_at: string; updated_at: string;
};

const AdminLegalPages = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [pages, setPages] = useState<Page[]>([]);
  const [sel, setSel] = useState<Page | null>(null);
  const [versions, setVersions] = useState<Version[]>([]);
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState<Version | null>(null);

  const loadPages = async () => {
    const { data } = await supabase.from("legal_pages" as any).select("*").order("sort_order");
    setPages((data as any) || []);
  };
  const loadVersions = async (p: Page) => {
    const { data } = await supabase.from("legal_page_versions" as any).select("*").eq("page_id", p.id).order("version", { ascending: false });
    const list = ((data as any) || []) as Version[];
    setVersions(list);
    const d = list.find((v) => v.status === "draft" || v.status === "legal_review");
    setEditing(d || null);
    setDraft(d?.content ?? list[0]?.content ?? "");
    setNote(d?.change_note ?? "");
  };
  useEffect(() => { loadPages(); }, []);
  useEffect(() => { if (sel) loadVersions(sel); }, [sel?.id]);

  const err = (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" });

  const saveDraft = async () => {
    if (!sel) return;
    if (editing) {
      const { error } = await supabase.from("legal_page_versions" as any).update({ content: draft, change_note: note, status: "draft", approved_by: null, approved_at: null }).eq("id", editing.id);
      if (error) return err(error);
    } else {
      const next = (versions[0]?.version || 0) + 1;
      const { error } = await supabase.from("legal_page_versions" as any).insert({ page_id: sel.id, version: next, content: draft, change_note: note, created_by: user?.id });
      if (error) return err(error);
    }
    toast({ title: "Draft saved" });
    loadVersions(sel);
  };

  const setStatus = async (v: Version, status: string) => {
    const patch: any = { status };
    if (status === "approved") {
      const hits = findBannedPhrases(v.content);
      if (hits.length) return toast({ title: "Cannot approve", description: `Remove prohibited claims: ${hits.join(", ")}`, variant: "destructive" });
      if (!v.content.trim()) return toast({ title: "Content is empty", variant: "destructive" });
      patch.approved_by = user?.id; patch.approved_at = new Date().toISOString();
    }
    const { error } = await supabase.from("legal_page_versions" as any).update(patch).eq("id", v.id);
    if (error) return err(error);
    toast({ title: `Marked ${VERSION_STATUS[status]}` });
    loadVersions(sel!);
  };

  const publish = async (v: Version) => {
    const { error } = await supabase.rpc("publish_legal_version" as any, { p_version_id: v.id });
    if (error) return err(error);
    toast({ title: `Version ${v.version} published` });
    loadPages(); loadVersions(sel!);
  };

  const badge = (s: string) => (
    <Badge variant={s === "published" ? "default" : s === "approved" ? "secondary" : "outline"}>{VERSION_STATUS[s] || s}</Badge>
  );

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2"><Scale className="w-6 h-6" /> Legal Pages</h1>
          <p className="text-sm text-muted-foreground">Draft → Pending Legal Review → Approved → Published. Nothing is published without admin approval.</p>
        </div>
        <div className="grid lg:grid-cols-[280px_1fr] gap-6">
          <Card><CardContent className="p-2 space-y-1">
            {pages.map((p) => (
              <button key={p.id} onClick={() => setSel(p)}
                className={`w-full text-left px-3 py-2 rounded-md text-sm flex items-center justify-between gap-2 ${sel?.id === p.id ? "bg-primary/10 text-primary" : "hover:bg-muted"}`}>
                <span className="flex items-center gap-2"><FileText className="w-4 h-4" />{p.title}</span>
                {p.published_version ? <span className="text-[10px] text-muted-foreground">v{p.published_version}</span> : <span className="text-[10px] text-muted-foreground">—</span>}
              </button>
            ))}
          </CardContent></Card>

          {!sel ? (
            <Card><CardContent className="p-12 text-center text-muted-foreground">Select a page to edit</CardContent></Card>
          ) : (
            <div className="space-y-4">
              <Card><CardContent className="p-4 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h2 className="font-semibold">{sel.title} {editing ? <>— editing v{editing.version} {badge(editing.status)}</> : "— new version"}</h2>
                  <a href={`/legal/${sel.slug}`} target="_blank" rel="noreferrer" className="text-xs text-primary flex items-center gap-1">View public page <ExternalLink className="w-3 h-3" /></a>
                </div>
                <p className="text-xs text-muted-foreground">Use placeholders such as [COMPANY ADDRESS], [CIN], [GSTIN] until real details are confirmed. Do not add licence numbers or approval claims that are not verified.</p>
                <Textarea rows={18} value={draft} onChange={(e) => setDraft(e.target.value)} className="font-mono text-xs" placeholder="Write the page content..." />
                <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Change note (what changed in this version)" maxLength={300} />
                <div className="flex gap-2 flex-wrap">
                  <Button onClick={saveDraft}>Save draft</Button>
                  {editing?.status === "draft" && <Button variant="outline" onClick={() => setStatus(editing, "legal_review")}>Send for legal review</Button>}
                </div>
              </CardContent></Card>

              <Card><CardContent className="p-4">
                <h3 className="font-semibold mb-3 text-sm">Version history</h3>
                {versions.length === 0 ? <p className="text-sm text-muted-foreground">No versions yet.</p> : (
                  <div className="space-y-2">
                    {versions.map((v) => (
                      <div key={v.id} className="border rounded-md p-3 flex items-center justify-between flex-wrap gap-2 text-sm">
                        <div>
                          <div className="flex items-center gap-2"><b>v{v.version}</b>{badge(v.status)}</div>
                          <p className="text-xs text-muted-foreground">
                            Created {new Date(v.created_at).toLocaleString()} · Modified {new Date(v.updated_at).toLocaleString()}
                            {v.approved_at && <> · Approved {new Date(v.approved_at).toLocaleString()}</>}
                            {v.published_at && <> · Published {new Date(v.published_at).toLocaleString()}</>}
                          </p>
                          {v.change_note && <p className="text-xs mt-1">{v.change_note}</p>}
                        </div>
                        <div className="flex gap-2">
                          {v.status === "legal_review" && <>
                            <Button size="sm" onClick={() => setStatus(v, "approved")}>Approve</Button>
                            <Button size="sm" variant="outline" onClick={() => setStatus(v, "draft")}>Return to draft</Button>
                          </>}
                          {v.status === "approved" && <Button size="sm" onClick={() => publish(v)}>Publish</Button>}
                          {(v.status === "draft" || v.status === "approved") && <Button size="sm" variant="ghost" onClick={() => setStatus(v, "archived")}>Archive</Button>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent></Card>
              <p className="text-[11px] text-muted-foreground">{LEGAL_DISCLAIMER}</p>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
};

export default AdminLegalPages;
