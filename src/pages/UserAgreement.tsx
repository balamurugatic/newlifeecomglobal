import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import jsPDF from "jspdf";
import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, Circle, Download, FileSignature } from "lucide-react";

type Doc = { slug: string; title: string; published_content: string | null; published_version: number | null; published_at: string | null };

const downloadPdf = (d: Doc) => {
  const pdf = new jsPDF({ unit: "pt", format: "a4" });
  const w = pdf.internal.pageSize.getWidth() - 80;
  pdf.setFontSize(14); pdf.text(d.title, 40, 50);
  pdf.setFontSize(9); pdf.text(`NEWLIFE GLOBAL E-COMMERCE PRIVATE LIMITED · Version ${d.published_version} · Effective ${new Date(d.published_at!).toLocaleDateString()}`, 40, 66);
  pdf.setFontSize(10);
  let y = 90;
  for (const line of pdf.splitTextToSize(d.published_content || "", w)) {
    if (y > pdf.internal.pageSize.getHeight() - 40) { pdf.addPage(); y = 50; }
    pdf.text(line, 40, y); y += 14;
  }
  pdf.save(`${d.slug}-v${d.published_version}.pdf`);
};

const Step = ({ done, label }: { done: boolean; label: string }) => (
  <div className="flex items-center gap-2 text-sm">{done ? <CheckCircle2 className="w-4 h-4 text-primary" /> : <Circle className="w-4 h-4 text-muted-foreground" />}{label}</div>
);

const UserAgreement = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [kyc, setKyc] = useState("not_submitted");
  const [acc, setAcc] = useState<any[]>([]);
  const [onb, setOnb] = useState<any>(null);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    if (!user) return;
    const [{ data: d }, { data: k }, { data: a }, { data: o }] = await Promise.all([
      (supabase.from("legal_pages" as any) as any).select("slug,title,published_content,published_version,published_at").in("slug", ["direct-seller-agreement", "code-of-conduct"]).order("sort_order"),
      supabase.from("user_kyc").select("status").eq("user_id", user.id).maybeSingle(),
      (supabase.from("legal_acceptances" as any) as any).select("*").eq("user_id", user.id).order("accepted_at", { ascending: false }),
      (supabase.from("direct_seller_onboarding" as any) as any).select("*").eq("user_id", user.id).maybeSingle(),
    ]);
    setDocs(d || []); setKyc(k?.status || "not_submitted"); setAcc(a || []); setOnb(o);
  };
  useEffect(() => { load(); }, [user]);

  const accepted = (d: Doc) => acc.some((a) => a.page_slug === d.slug && a.version === d.published_version);
  const ready = docs.length === 2 && docs.every((d) => d.published_content);
  const allAccepted = ready && docs.every(accepted);
  const kycOk = kyc === "approved";

  const submit = async () => {
    setBusy(true);
    const { error } = await supabase.rpc("accept_direct_seller_terms" as any);
    setBusy(false);
    if (error) return toast({ title: "Could not submit", description: error.message, variant: "destructive" });
    toast({ title: "Accepted and submitted for admin approval" }); setAgree(false); load();
  };

  return (
    <UserDashboardLayout>
      <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
        <h1 className="font-display text-2xl font-bold flex items-center gap-2"><FileSignature className="w-6 h-6 text-primary" /> Direct Seller Agreement</h1>

        <Card><CardContent className="p-4 grid sm:grid-cols-2 gap-2">
          <Step done={kycOk} label="KYC verified" />
          <Step done={allAccepted} label="Agreement & Code of Conduct accepted" />
          <Step done={!!onb?.final_submitted_at && allAccepted} label="Final submission" />
          <Step done={!!onb?.admin_approved_at} label="Admin approval" />
        </CardContent></Card>

        {!kycOk && <Card><CardContent className="p-4 text-sm">Complete your KYC first. <Link to="/dashboard/kyc" className="text-primary">Go to KYC →</Link></CardContent></Card>}

        {!ready ? (
          <Card><CardContent className="p-6 text-sm text-muted-foreground">The approved agreement has not been published yet. Please check back later.</CardContent></Card>
        ) : docs.map((d) => (
          <Card key={d.slug}><CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <p className="font-semibold">{d.title}</p>
                <p className="text-xs text-muted-foreground">Version {d.published_version} · Effective {new Date(d.published_at!).toLocaleDateString()}</p>
              </div>
              <div className="flex gap-2 items-center">
                <Badge>Approved</Badge>
                {accepted(d) && <Badge variant="secondary">Accepted</Badge>}
                <Button size="sm" variant="outline" onClick={() => downloadPdf(d)}><Download className="w-3 h-3 mr-1" /> PDF</Button>
              </div>
            </div>
            <div className="max-h-80 overflow-y-auto border rounded-md p-3 text-xs leading-6 whitespace-pre-wrap bg-muted/30">{d.published_content}</div>
          </CardContent></Card>
        ))}

        {ready && kycOk && !allAccepted && (
          <Card><CardContent className="p-4 space-y-3">
            <label className="flex items-start gap-2 text-sm cursor-pointer">
              <Checkbox checked={agree} onCheckedChange={(v) => setAgree(!!v)} className="mt-0.5" />
              I have read and agree to the Direct Seller Agreement and Code of Conduct.
            </label>
            <Button className="w-full" disabled={!agree || busy} onClick={submit}>{busy ? "Submitting..." : "Accept & submit"}</Button>
          </CardContent></Card>
        )}

        {allAccepted && !onb?.admin_approved_at && <p className="text-sm text-center text-muted-foreground">Submitted — waiting for admin approval.</p>}

        {acc.length > 0 && <Card><CardContent className="p-4">
          <p className="font-semibold text-sm mb-2">Your acceptance history</p>
          {acc.map((a) => <p key={a.id} className="text-xs text-muted-foreground">{new Date(a.accepted_at).toLocaleString()} · {a.page_slug === "code-of-conduct" ? "Code of Conduct" : "Direct Seller Agreement"} v{a.version} · {a.status}</p>)}
        </CardContent></Card>}
      </div>
    </UserDashboardLayout>
  );
};
export default UserAgreement;
