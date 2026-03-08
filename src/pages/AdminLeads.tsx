import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Download, Search, MessageCircle, Trash2 } from "lucide-react";

type Lead = {
  id: string;
  full_name: string;
  mobile: string;
  whatsapp_number: string | null;
  city: string | null;
  state: string;
  interested_products: string | null;
  status: string;
  created_at: string;
};

const AdminLeads = () => {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) navigate("/training/login");
  }, [user, isAdmin, loading]);

  useEffect(() => {
    if (!user || !isAdmin) return;
    fetchLeads();
  }, [user, isAdmin]);

  const fetchLeads = async () => {
    const { data } = await supabase.from("distributor_leads").select("*").order("created_at", { ascending: false });
    if (data) setLeads(data as Lead[]);
  };

  const deleteLead = async (id: string) => {
    if (!confirm("Delete this lead?")) return;
    await supabase.from("distributor_leads").delete().eq("id", id);
    fetchLeads();
  };

  const exportCSV = () => {
    const headers = ["Name", "Mobile", "WhatsApp", "City", "State", "Interested", "Status", "Date"];
    const rows = leads.map((l) => [
      l.full_name, l.mobile, l.whatsapp_number || "", l.city || "", l.state,
      l.interested_products || "", l.status, new Date(l.created_at).toLocaleDateString("en-IN"),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.map((c) => `"${c}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `leads-${new Date().toISOString().split("T")[0]}.csv`; a.click();
  };

  const sendWelcome = (name: string, whatsapp: string) => {
    const number = (whatsapp || "").replace(/\D/g, "");
    const fullNum = number.startsWith("91") ? number : `91${number}`;
    const msg = encodeURIComponent(
      `🎉 Welcome to NEWLIFE GLOBAL!\n\nDear ${name},\n\n📚 Training: ${window.location.origin}/training\n📦 Catalogue: ${window.location.origin}/catalogue\n\n— Team NEWLIFE`
    );
    window.open(`https://wa.me/${fullNum}?text=${msg}`, "_blank");
  };

  const filtered = leads.filter((l) =>
    l.full_name.toLowerCase().includes(search.toLowerCase()) ||
    l.mobile.includes(search) ||
    (l.city || "").toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <div className="min-h-screen flex items-center justify-center"><p>Loading...</p></div>;
  if (!user || !isAdmin) return null;

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/admin"><Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4" /></Button></Link>
            <h1 className="font-display text-lg font-bold text-foreground">Leads Management</h1>
          </div>
          <Button onClick={exportCSV} size="sm" variant="outline" className="rounded-full">
            <Download className="w-4 h-4 mr-1" /> Export CSV
          </Button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-6 space-y-4">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search leads..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10 h-10 bg-card border-border rounded-xl" />
        </div>

        <p className="text-sm text-muted-foreground">{filtered.length} leads found</p>

        <div className="space-y-3">
          {filtered.map((lead) => (
            <Card key={lead.id} className="bg-card">
              <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <p className="font-display font-bold text-foreground text-sm">{lead.full_name}</p>
                  <p className="text-xs text-muted-foreground">
                    📱 {lead.mobile} {lead.city && `• 📍 ${lead.city}, ${lead.state}`}
                    {lead.interested_products && ` • 📦 ${lead.interested_products}`}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {new Date(lead.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" className="rounded-full text-xs" onClick={() => sendWelcome(lead.full_name, lead.whatsapp_number || lead.mobile)}>
                    <MessageCircle className="w-3 h-3 mr-1" /> Welcome
                  </Button>
                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => deleteLead(lead.id)}>
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AdminLeads;
