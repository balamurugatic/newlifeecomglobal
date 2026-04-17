import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { FileText, Download, Send, RefreshCw, FileCheck } from "lucide-react";

type Doc = {
  id: string;
  document_type: "welcome_letter" | "gst_invoice";
  document_number: string | null;
  file_path: string;
  file_url: string | null;
  metadata: any;
  created_at: string;
};

const UserDocuments = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [waNumber, setWaNumber] = useState<string>("919087843077");
  const [memberCode, setMemberCode] = useState<string>("");

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const [{ data }, { data: settings }, { data: m }] = await Promise.all([
      supabase.from("user_documents").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
      supabase.from("company_settings").select("whatsapp_number").limit(1).maybeSingle(),
      supabase.from("mlm_members").select("member_code").eq("user_id", user.id).maybeSingle(),
    ]);
    setDocs((data as Doc[]) || []);
    if (settings?.whatsapp_number) setWaNumber(settings.whatsapp_number);
    if (m?.member_code) setMemberCode(m.member_code);
    setLoading(false);
  };

  useEffect(() => { load(); }, [user]);

  const refreshUrl = async (doc: Doc): Promise<string | null> => {
    const { data } = await supabase.storage.from("user-documents").createSignedUrl(doc.file_path, 3600);
    return data?.signedUrl || null;
  };

  const downloadDoc = async (doc: Doc) => {
    setBusy(doc.id);
    const url = await refreshUrl(doc);
    if (url) window.open(url, "_blank");
    else toast({ title: "Download failed", variant: "destructive" });
    setBusy(null);
  };

  const generate = async (type: "welcome_letter" | "gst_invoice") => {
    if (!user) return;
    setBusy(type);
    try {
      const { error } = await supabase.functions.invoke("generate-user-document", {
        body: { user_id: user.id, document_type: type },
      });
      if (error) throw error;
      toast({ title: "Document generated!" });
      await load();
    } catch (e: any) {
      toast({ title: "Generation failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const shareWhatsApp = async (doc: Doc) => {
    const url = await refreshUrl(doc);
    const label = doc.document_type === "welcome_letter" ? "Welcome Letter" : "GST Invoice";
    const msg = `Hello! Sharing my ${label} from NEWLIFE GLOBAL.\n\nMember ID: ${memberCode || "N/A"}\nDocument: ${doc.document_number}\n\nDownload: ${url}`;
    window.open(`https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  const welcome = docs.find(d => d.document_type === "welcome_letter");
  const invoice = docs.find(d => d.document_type === "gst_invoice");

  return (
    <UserDashboardLayout>
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-foreground">📄 My Documents</h1>
          <p className="text-sm text-muted-foreground mt-1">Download your welcome letter and GST invoice anytime.</p>
        </div>

        {loading ? (
          <p className="text-muted-foreground text-sm">Loading...</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-5">
            <DocCard
              title="Welcome Letter"
              icon={FileCheck}
              doc={welcome}
              busy={busy}
              onGenerate={() => generate("welcome_letter")}
              onDownload={downloadDoc}
              onShare={shareWhatsApp}
              emptyText="Your welcome letter is being prepared."
            />
            <DocCard
              title="GST Invoice"
              icon={FileText}
              doc={invoice}
              busy={busy}
              onGenerate={() => generate("gst_invoice")}
              onDownload={downloadDoc}
              onShare={shareWhatsApp}
              emptyText="Invoice will appear after package payment is approved."
            />
          </div>
        )}
      </div>
    </UserDashboardLayout>
  );
};

const DocCard = ({ title, icon: Icon, doc, busy, onGenerate, onDownload, onShare, emptyText }: any) => (
  <Card className="bg-card">
    <CardContent className="p-6">
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
          <Icon className="w-6 h-6 text-primary" />
        </div>
        <div className="flex-1">
          <h3 className="font-display font-bold text-foreground">{title}</h3>
          {doc ? (
            <>
              <p className="text-xs text-muted-foreground mt-1">Doc # {doc.document_number}</p>
              <p className="text-xs text-muted-foreground">Issued {new Date(doc.created_at).toLocaleDateString("en-IN")}</p>
              <div className="flex flex-wrap gap-2 mt-4">
                <Button size="sm" onClick={() => onDownload(doc)} disabled={busy === doc.id}>
                  <Download className="w-4 h-4 mr-1" /> Download
                </Button>
                <Button size="sm" variant="outline" onClick={() => onShare(doc)}>
                  <Send className="w-4 h-4 mr-1" /> WhatsApp
                </Button>
                <Button size="sm" variant="ghost" onClick={onGenerate} disabled={busy}>
                  <RefreshCw className="w-3.5 h-3.5 mr-1" /> Regenerate
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="text-xs text-muted-foreground mt-1">{emptyText}</p>
              <Button size="sm" className="mt-4" onClick={onGenerate} disabled={!!busy}>
                {busy ? "Generating..." : "Generate Now"}
              </Button>
            </>
          )}
        </div>
      </div>
    </CardContent>
  </Card>
);

export default UserDocuments;
