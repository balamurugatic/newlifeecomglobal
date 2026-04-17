import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { FileText, Download, Send, RefreshCw, Save } from "lucide-react";

const AdminDocuments = () => {
  const { toast } = useToast();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [tplId, setTplId] = useState<string>("");
  const [welcomeTpl, setWelcomeTpl] = useState("");
  const [gstin, setGstin] = useState("");
  const [waNumber, setWaNumber] = useState("919087843077");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("user_documents")
      .select("*, profiles!inner(full_name, mobile, user_id)")
      .order("created_at", { ascending: false })
      .limit(200);
    // join manually since we don't have FK
    const userIds = [...new Set((data || []).map((d: any) => d.user_id))];
    const { data: profs } = await supabase.from("profiles").select("user_id, full_name, mobile").in("user_id", userIds);
    const { data: members } = await supabase.from("mlm_members").select("user_id, member_code").in("user_id", userIds);
    const profMap = new Map((profs || []).map(p => [p.user_id, p]));
    const memMap = new Map((members || []).map(m => [m.user_id, m]));
    setRows((data || []).map((d: any) => ({
      ...d,
      user_name: profMap.get(d.user_id)?.full_name || "—",
      user_mobile: profMap.get(d.user_id)?.mobile || "",
      member_code: memMap.get(d.user_id)?.member_code || "",
    })));

    const { data: s } = await supabase.from("company_settings").select("*").limit(1).maybeSingle();
    if (s) {
      setTplId(s.id);
      setWelcomeTpl((s as any).welcome_template || "");
      setGstin((s as any).gstin || "");
      setWaNumber(s.whatsapp_number || "919087843077");
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const fetchRows = async () => load();

  const downloadDoc = async (doc: any) => {
    setBusy(doc.id);
    const { data } = await supabase.storage.from("user-documents").createSignedUrl(doc.file_path, 3600);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
    setBusy(null);
  };

  const resendWA = async (doc: any) => {
    const { data } = await supabase.storage.from("user-documents").createSignedUrl(doc.file_path, 3600 * 24 * 7);
    const label = doc.document_type === "welcome_letter" ? "Welcome Letter" : "GST Invoice";
    const msg = `Hello ${doc.user_name},\n\nYour ${label} from NEWLIFE GLOBAL is ready.\nMember ID: ${doc.member_code}\nDoc: ${doc.document_number}\n\nDownload: ${data?.signedUrl}`;
    const num = (doc.user_mobile || waNumber).replace(/\D/g, "");
    const wa = num.length === 10 ? `91${num}` : num;
    window.open(`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  const regenerate = async (doc: any) => {
    setBusy(doc.id);
    try {
      const { error } = await supabase.functions.invoke("generate-user-document", {
        body: { user_id: doc.user_id, document_type: doc.document_type },
      });
      if (error) throw error;
      toast({ title: "Regenerated" });
      await fetchRows();
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    }
    setBusy(null);
  };

  const saveTemplate = async () => {
    const { error } = await supabase.from("company_settings").update({
      welcome_template: welcomeTpl,
      gstin,
    }).eq("id", tplId);
    if (error) toast({ title: "Save failed", description: error.message, variant: "destructive" });
    else toast({ title: "Templates saved" });
  };

  const filtered = rows.filter(r =>
    !search ||
    r.user_name?.toLowerCase().includes(search.toLowerCase()) ||
    r.member_code?.toLowerCase().includes(search.toLowerCase()) ||
    r.document_number?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AdminLayout>
      <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">
        <div className="flex items-center gap-3">
          <FileText className="w-6 h-6 text-primary" />
          <h1 className="font-display text-2xl font-bold">Documents</h1>
        </div>

        <Card>
          <CardContent className="p-5 space-y-3">
            <h3 className="font-display font-bold text-sm text-foreground">Templates & GSTIN</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">GSTIN</Label>
                <Input value={gstin} onChange={e => setGstin(e.target.value)} className="h-9" />
              </div>
              <div className="flex items-end">
                <Button size="sm" onClick={saveTemplate}><Save className="w-4 h-4 mr-1" /> Save</Button>
              </div>
            </div>
            <div>
              <Label className="text-xs">Welcome Letter Message</Label>
              <Textarea value={welcomeTpl} onChange={e => setWelcomeTpl(e.target.value)} rows={3} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-4 gap-3">
              <Input placeholder="Search by name, member ID, doc #" value={search} onChange={e => setSearch(e.target.value)} className="max-w-sm h-9" />
              <Button size="sm" variant="outline" onClick={load}><RefreshCw className="w-4 h-4 mr-1" /> Refresh</Button>
            </div>

            {loading ? <p className="text-sm text-muted-foreground">Loading...</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left border-b border-border">
                      <th className="py-2 px-2">User</th>
                      <th className="py-2 px-2">Member</th>
                      <th className="py-2 px-2">Type</th>
                      <th className="py-2 px-2">Doc #</th>
                      <th className="py-2 px-2">Date</th>
                      <th className="py-2 px-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(r => (
                      <tr key={r.id} className="border-b border-border/50">
                        <td className="py-2 px-2">{r.user_name}</td>
                        <td className="py-2 px-2 font-mono text-xs">{r.member_code || "—"}</td>
                        <td className="py-2 px-2">{r.document_type === "welcome_letter" ? "Welcome" : "GST Invoice"}</td>
                        <td className="py-2 px-2 font-mono text-xs">{r.document_number}</td>
                        <td className="py-2 px-2 text-xs">{new Date(r.created_at).toLocaleDateString("en-IN")}</td>
                        <td className="py-2 px-2 text-right">
                          <div className="inline-flex gap-1">
                            <Button size="sm" variant="ghost" onClick={() => downloadDoc(r)} disabled={busy === r.id}>
                              <Download className="w-3.5 h-3.5" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => resendWA(r)}>
                              <Send className="w-3.5 h-3.5" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => regenerate(r)} disabled={busy === r.id}>
                              <RefreshCw className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filtered.length === 0 && (
                      <tr><td colSpan={6} className="py-8 text-center text-muted-foreground text-sm">No documents yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
};

export default AdminDocuments;
