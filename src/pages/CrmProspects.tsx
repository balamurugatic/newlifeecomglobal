import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Plus, X, MessageCircle } from "lucide-react";

type Prospect = {
  id: string; name: string; mobile: string; city: string | null;
  source: string; interest_level: string; notes: string | null;
  status: string; converted: boolean; created_at: string;
};

const sources = ["Facebook", "WhatsApp", "Instagram", "Reference", "Walk-in"];
const levels = ["Hot", "Warm", "Cold"];

const CrmProspects = () => {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", mobile: "", city: "", source: "Walk-in", interest_level: "Warm", notes: "" });

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) navigate("/training/login");
  }, [user, isAdmin, loading]);

  const fetchProspects = async () => {
    const { data } = await supabase.from("prospects").select("*").order("created_at", { ascending: false });
    if (data) setProspects(data as Prospect[]);
  };

  useEffect(() => { if (user && isAdmin) fetchProspects(); }, [user, isAdmin]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.mobile.trim()) { toast({ title: "Name and mobile required", variant: "destructive" }); return; }
    const { error } = await supabase.from("prospects").insert({
      name: form.name.trim(), mobile: form.mobile.trim(), city: form.city.trim() || null,
      source: form.source, interest_level: form.interest_level, notes: form.notes.trim() || null,
      created_by: user?.id,
    });
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Prospect added!" });
    setForm({ name: "", mobile: "", city: "", source: "Walk-in", interest_level: "Warm", notes: "" });
    setShowForm(false);
    fetchProspects();
  };

  const sendWhatsApp = (p: Prospect, template: string) => {
    const msg = encodeURIComponent(template.replace("{name}", p.name));
    window.open(`https://wa.me/91${p.mobile}?text=${msg}`, "_blank");
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center"><p>Loading...</p></div>;
  if (!user || !isAdmin) return null;

  const grouped = { Hot: prospects.filter(p => p.interest_level === "Hot" && !p.converted), Warm: prospects.filter(p => p.interest_level === "Warm" && !p.converted), Cold: prospects.filter(p => p.interest_level === "Cold" && !p.converted) };
  const colors: Record<string, string> = { Hot: "border-l-4 border-l-destructive", Warm: "border-l-4 border-l-accent", Cold: "border-l-4 border-l-muted-foreground" };

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/crm"><Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4" /></Button></Link>
            <h1 className="font-display text-lg font-bold text-foreground">Prospecting Pipeline</h1>
          </div>
          <Button size="sm" onClick={() => setShowForm(true)}><Plus className="w-4 h-4 mr-1" /> Add Guest</Button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {showForm && (
          <Card className="mb-6">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-base">Add New Guest</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setShowForm(false)}><X className="w-4 h-4" /></Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAdd} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div><Label className="text-xs uppercase text-muted-foreground">Name *</Label><Input value={form.name} onChange={e => setForm({...form, name: e.target.value})} required /></div>
                <div><Label className="text-xs uppercase text-muted-foreground">Mobile *</Label><Input type="tel" value={form.mobile} onChange={e => setForm({...form, mobile: e.target.value})} required /></div>
                <div><Label className="text-xs uppercase text-muted-foreground">City</Label><Input value={form.city} onChange={e => setForm({...form, city: e.target.value})} /></div>
                <div><Label className="text-xs uppercase text-muted-foreground">Source</Label>
                  <select value={form.source} onChange={e => setForm({...form, source: e.target.value})} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">{sources.map(s => <option key={s}>{s}</option>)}</select>
                </div>
                <div><Label className="text-xs uppercase text-muted-foreground">Interest Level</Label>
                  <select value={form.interest_level} onChange={e => setForm({...form, interest_level: e.target.value})} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">{levels.map(l => <option key={l}>{l}</option>)}</select>
                </div>
                <div><Label className="text-xs uppercase text-muted-foreground">Notes</Label><Input value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} /></div>
                <div className="sm:col-span-2 lg:col-span-3"><Button type="submit" className="w-full sm:w-auto">Save Guest</Button></div>
              </form>
            </CardContent>
          </Card>
        )}

        <div className="grid md:grid-cols-3 gap-6">
          {(["Hot", "Warm", "Cold"] as const).map(level => (
            <div key={level}>
              <h2 className="font-display font-bold text-foreground mb-3 flex items-center gap-2">
                <span className={`w-3 h-3 rounded-full ${level === "Hot" ? "bg-destructive" : level === "Warm" ? "bg-accent" : "bg-muted-foreground"}`} />
                {level} ({grouped[level].length})
              </h2>
              <div className="space-y-3">
                {grouped[level].map(p => (
                  <Card key={p.id} className={`${colors[level]}`}>
                    <CardContent className="p-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-semibold text-foreground text-sm">{p.name}</p>
                          <p className="text-xs text-muted-foreground">{p.mobile} · {p.city || "—"}</p>
                          <p className="text-xs text-muted-foreground mt-1">Source: {p.source}</p>
                          {p.notes && <p className="text-xs text-muted-foreground mt-1 italic">{p.notes}</p>}
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => sendWhatsApp(p, "Hi {name}, this is from NEWLIFE GLOBAL. We'd love to discuss our business opportunity with you!")}>
                          <MessageCircle className="w-4 h-4 text-primary" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
                {grouped[level].length === 0 && <p className="text-xs text-muted-foreground text-center py-4">No prospects</p>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default CrmProspects;
