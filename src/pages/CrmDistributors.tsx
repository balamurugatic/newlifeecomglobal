import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Plus, X, MessageCircle, Edit2, Save } from "lucide-react";
import { format } from "date-fns";

type Distributor = {
  id: string; name: string; mobile: string; city: string | null;
  join_date: string; sponsor_name: string | null; rank: string | null;
  status: string; starter_package: string | null; team_count: number;
  last_activity: string | null; coaching_notes: string | null;
};

const CrmDistributors = () => {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [distributors, setDistributors] = useState<Distributor[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingNotes, setEditingNotes] = useState<string | null>(null);
  const [notesText, setNotesText] = useState("");
  const [form, setForm] = useState({ name: "", mobile: "", city: "", sponsor_name: "", rank: "Starter" });

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) navigate("/training/login");
  }, [user, isAdmin, loading]);

  const fetchAll = async () => {
    const { data } = await supabase.from("managed_distributors").select("*").order("join_date", { ascending: false });
    if (data) setDistributors(data as Distributor[]);
  };

  useEffect(() => { if (user && isAdmin) fetchAll(); }, [user, isAdmin]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.mobile.trim()) { toast({ title: "Name and mobile required", variant: "destructive" }); return; }
    const { error } = await supabase.from("managed_distributors").insert({
      name: form.name.trim(), mobile: form.mobile.trim(), city: form.city.trim() || null,
      sponsor_name: form.sponsor_name.trim() || null, rank: form.rank, created_by: user?.id,
    });
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Distributor added!" });
    setForm({ name: "", mobile: "", city: "", sponsor_name: "", rank: "Starter" });
    setShowForm(false);
    fetchAll();
  };

  const toggleStatus = async (d: Distributor) => {
    const newStatus = d.status === "Active" ? "Inactive" : "Active";
    await supabase.from("managed_distributors").update({ status: newStatus }).eq("id", d.id);
    fetchAll();
  };

  const saveNotes = async (id: string) => {
    await supabase.from("managed_distributors").update({ coaching_notes: notesText }).eq("id", id);
    setEditingNotes(null);
    fetchAll();
  };

  const sendMsg = (d: Distributor, msg: string) => {
    window.open(`https://wa.me/91${d.mobile}?text=${encodeURIComponent(msg.replace("{name}", d.name))}`, "_blank");
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center"><p>Loading...</p></div>;
  if (!user || !isAdmin) return null;

  const active = distributors.filter(d => d.status === "Active");
  const inactive = distributors.filter(d => d.status === "Inactive");

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/crm"><Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4" /></Button></Link>
            <h1 className="font-display text-lg font-bold text-foreground">Distributor Management</h1>
          </div>
          <Button size="sm" onClick={() => setShowForm(true)}><Plus className="w-4 h-4 mr-1" /> Add</Button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {showForm && (
          <Card className="mb-6">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-base">Add Distributor</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setShowForm(false)}><X className="w-4 h-4" /></Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAdd} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div><Label className="text-xs uppercase text-muted-foreground">Name *</Label><Input value={form.name} onChange={e => setForm({...form, name: e.target.value})} required /></div>
                <div><Label className="text-xs uppercase text-muted-foreground">Mobile *</Label><Input type="tel" value={form.mobile} onChange={e => setForm({...form, mobile: e.target.value})} required /></div>
                <div><Label className="text-xs uppercase text-muted-foreground">City</Label><Input value={form.city} onChange={e => setForm({...form, city: e.target.value})} /></div>
                <div><Label className="text-xs uppercase text-muted-foreground">Sponsor</Label><Input value={form.sponsor_name} onChange={e => setForm({...form, sponsor_name: e.target.value})} /></div>
                <div><Label className="text-xs uppercase text-muted-foreground">Rank</Label>
                  <select value={form.rank} onChange={e => setForm({...form, rank: e.target.value})} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                    {["Starter", "Bronze", "Silver", "Gold", "Platinum", "Diamond"].map(r => <option key={r}>{r}</option>)}
                  </select>
                </div>
                <div className="flex items-end"><Button type="submit">Save</Button></div>
              </form>
            </CardContent>
          </Card>
        )}

        <h2 className="font-display font-bold text-foreground mb-3">Active ({active.length})</h2>
        <div className="space-y-3 mb-8">
          {active.map(d => (
            <Card key={d.id}>
              <CardContent className="p-4">
                <div className="flex flex-col sm:flex-row justify-between gap-3">
                  <div>
                    <p className="font-semibold text-foreground text-sm">{d.name} <span className="text-xs font-normal bg-primary/10 text-primary px-2 py-0.5 rounded-full ml-1">{d.rank}</span></p>
                    <p className="text-xs text-muted-foreground">{d.mobile} · {d.city || "—"} · Joined {format(new Date(d.join_date), "dd MMM yyyy")}</p>
                    {d.sponsor_name && <p className="text-xs text-muted-foreground">Sponsor: {d.sponsor_name}</p>}
                    <p className="text-xs text-muted-foreground">Team: {d.team_count}</p>
                    {editingNotes === d.id ? (
                      <div className="mt-2 flex gap-2">
                        <Input value={notesText} onChange={e => setNotesText(e.target.value)} className="h-8 text-xs" placeholder="Coaching notes..." />
                        <Button size="sm" variant="outline" onClick={() => saveNotes(d.id)}><Save className="w-3 h-3" /></Button>
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground italic mt-1 cursor-pointer" onClick={() => { setEditingNotes(d.id); setNotesText(d.coaching_notes || ""); }}>
                        {d.coaching_notes || "Click to add coaching notes..."} <Edit2 className="w-3 h-3 inline" />
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2 flex-wrap items-start">
                    <Button variant="ghost" size="sm" onClick={() => sendMsg(d, "Hi {name}! 🌟 Keep up the great work at NEWLIFE GLOBAL. Your success inspires us all!")}><MessageCircle className="w-4 h-4" /></Button>
                    <Button variant="outline" size="sm" className="text-xs" onClick={() => toggleStatus(d)}>Mark Inactive</Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {inactive.length > 0 && (
          <>
            <h2 className="font-display font-bold text-foreground mb-3">Inactive ({inactive.length})</h2>
            <div className="space-y-3">
              {inactive.map(d => (
                <Card key={d.id} className="opacity-60">
                  <CardContent className="p-4 flex justify-between items-center">
                    <div>
                      <p className="font-semibold text-foreground text-sm">{d.name} · {d.rank}</p>
                      <p className="text-xs text-muted-foreground">{d.mobile}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="sm" onClick={() => sendMsg(d, "Hi {name}, we miss you at NEWLIFE GLOBAL! 🌿 Let's reconnect and get back on track.")}><MessageCircle className="w-4 h-4" /></Button>
                      <Button variant="outline" size="sm" className="text-xs" onClick={() => toggleStatus(d)}>Reactivate</Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default CrmDistributors;
