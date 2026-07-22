import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Download, Printer, Send, RefreshCw, Receipt, Search } from "lucide-react";

type Bill = {
  id: string;
  document_number: string | null;
  file_path: string;
  file_url: string | null;
  metadata: any;
  created_at: string;
};

const money = (n: any) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const UserBills = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [wa, setWa] = useState("919087843077");

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const [{ data }, { data: s }] = await Promise.all([
      supabase.from("user_documents").select("*").eq("user_id", user.id).eq("document_type", "gst_invoice").order("created_at", { ascending: false }),
      supabase.from("company_settings").select("whatsapp_number").limit(1).maybeSingle(),
    ]);
    setBills((data as Bill[]) || []);
    if (s?.whatsapp_number) setWa(s.whatsapp_number);
    setLoading(false);
  };
  useEffect(() => { load(); }, [user]);

  const signedUrl = async (b: Bill) => {
    const { data } = await supabase.storage.from("user-documents").createSignedUrl(b.file_path, 3600);
    return data?.signedUrl || null;
  };

  const view = async (b: Bill) => { const u = await signedUrl(b); if (u) window.open(u, "_blank"); };
  const download = async (b: Bill) => {
    const u = await signedUrl(b);
    if (!u) return toast({ title: "Failed", variant: "destructive" });
    const a = document.createElement("a"); a.href = u; a.download = `${b.document_number || "invoice"}.pdf`; a.click();
  };
  const print = async (b: Bill) => {
    const u = await signedUrl(b);
    if (!u) return;
    const w = window.open(u, "_blank");
    setTimeout(() => w?.print(), 900);
  };
  const share = async (b: Bill) => {
    const u = await signedUrl(b);
    const msg = `My GST Invoice ${b.document_number} from NEWLIFE GLOBAL.\n${u}`;
    window.open(`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`, "_blank");
  };
  const regen = async () => {
    if (!user) return;
    setBusy("regen");
    const { error } = await supabase.functions.invoke("generate-user-document", {
      body: { user_id: user.id, document_type: "gst_invoice" },
    });
    setBusy(null);
    if (error) return toast({ title: "Failed", description: error.message, variant: "destructive" });
    toast({ title: "Bill regenerated" });
    load();
  };

  const filtered = bills.filter(b => !q || (b.document_number || "").toLowerCase().includes(q.toLowerCase()) || (b.metadata?.package || "").toLowerCase().includes(q.toLowerCase()));

  return (
    <UserDashboardLayout>
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <h1 className="font-display text-2xl md:text-3xl font-bold text-foreground flex items-center gap-2">
              <Receipt className="w-7 h-7 text-primary" /> My Bills / Purchase History
            </h1>
            <p className="text-sm text-muted-foreground mt-1">All GST invoices for your package purchases. Valid for GST filing.</p>
          </div>
          <Button onClick={regen} disabled={busy === "regen"} variant="outline">
            <RefreshCw className="w-4 h-4 mr-1" /> {busy === "regen" ? "Generating…" : "Regenerate Latest"}
          </Button>
        </div>

        <div className="relative max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search invoice # or package…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>

        {loading ? (
          <p className="text-muted-foreground text-sm">Loading…</p>
        ) : filtered.length === 0 ? (
          <Card><CardContent className="p-10 text-center text-muted-foreground">
            <Receipt className="w-10 h-10 mx-auto mb-3 opacity-50" />
            No bills yet. Your GST invoice will appear here once a package purchase is approved.
          </CardContent></Card>
        ) : (
          <div className="grid gap-3">
            {filtered.map((b) => {
              const m = b.metadata || {};
              return (
                <Card key={b.id} className="bg-card">
                  <CardContent className="p-5 flex flex-wrap items-center gap-4 justify-between">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                        <Receipt className="w-6 h-6 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold truncate">Invoice {b.document_number}</div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {new Date(b.created_at).toLocaleDateString("en-IN")} • {m.package || "Package"} • {m.items ?? "—"} item(s)
                        </div>
                        <div className="text-xs mt-1 flex flex-wrap gap-x-4 gap-y-0.5">
                          <span>Taxable: <b>{money(m.taxable)}</b></span>
                          <span>GST: <b>{money(m.gst)}</b></span>
                          <span className="text-primary">Total: <b>{money(m.amount)}</b></span>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => view(b)}>View</Button>
                      <Button size="sm" onClick={() => download(b)}><Download className="w-4 h-4 mr-1" /> PDF</Button>
                      <Button size="sm" variant="outline" onClick={() => print(b)}><Printer className="w-4 h-4 mr-1" /> Print</Button>
                      <Button size="sm" variant="ghost" onClick={() => share(b)}><Send className="w-4 h-4 mr-1" /> WhatsApp</Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </UserDashboardLayout>
  );
};

export default UserBills;
