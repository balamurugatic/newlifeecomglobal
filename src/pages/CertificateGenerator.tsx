import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { Award, Download, ArrowLeft } from "lucide-react";

const CertificateGenerator = () => {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [certHtml, setCertHtml] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="glass-card p-10 text-center max-w-md">
          <Award className="w-12 h-12 text-primary mx-auto mb-4" />
          <h2 className="font-display text-2xl font-bold text-foreground mb-2">Admin Access Required</h2>
          <p className="text-muted-foreground mb-6">Only admins can generate certificates.</p>
          <Button onClick={() => navigate("/training/login")} className="rounded-full">Login as Admin</Button>
        </div>
      </div>
    );
  }

  const handleGenerate = async () => {
    if (!name.trim()) return;
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("generate-certificate", { body: { name: name.trim(), date } });
    setBusy(false);
    if (error || !data?.html) {
      toast({ title: "Could not generate certificate", description: data?.error || "Admin verification failed.", variant: "destructive" });
      return;
    }
    setCertHtml(data.html);
  };

  const handlePrint = () => {
    if (!certHtml) return;
    const w = window.open("", "", "width=900,height=700");
    if (!w) return;
    w.document.write(`
      <html><head><title>Certificate</title>
      <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800&family=Inter:wght@400;500&display=swap" rel="stylesheet">
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Inter', sans-serif; }
        @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
      </style></head><body>${certHtml}</body></html>
    `);
    w.document.close();
    setTimeout(() => { w.print(); w.close(); }, 500);
  };

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-4xl mx-auto">
        <Button variant="ghost" onClick={() => navigate(-1)} className="mb-6">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back
        </Button>

        <div className="glass-card p-8 mb-8">
          <h1 className="font-display text-3xl font-bold text-foreground mb-6 flex items-center gap-3">
            <Award className="w-8 h-8 text-primary" /> Certificate Generator
          </h1>
          <div className="grid sm:grid-cols-2 gap-4 mb-6">
            <div className="space-y-1.5">
              <Label>Recipient Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter full name" className="h-12 bg-secondary border-border rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Label>Completion Date</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-12 bg-secondary border-border rounded-xl" />
            </div>
          </div>
          <div className="flex gap-3">
            <Button onClick={handleGenerate} disabled={!name.trim() || busy} className="btn-gold rounded-full">
              <Award className="w-4 h-4 mr-2" /> Generate Certificate
            </Button>
            {certHtml && (
              <Button onClick={handlePrint} variant="outline" className="rounded-full">
                <Download className="w-4 h-4 mr-2" /> Download / Print
              </Button>
            )}
          </div>
        </div>

        {certHtml && <div dangerouslySetInnerHTML={{ __html: certHtml }} />}
      </div>
    </div>
  );
};

export default CertificateGenerator;
