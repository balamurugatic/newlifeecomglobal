import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Plus, X, MessageCircle, CheckCircle } from "lucide-react";
import { format } from "date-fns";

type FollowUp = {
  id: string; prospect_id: string | null; customer_id: string | null;
  follow_up_number: number; scheduled_date: string; completed_date: string | null;
  type: string; notes: string | null; prospects?: { name: string; mobile: string } | null;
  customer_care?: { name: string; mobile: string } | null;
};

type Prospect = { id: string; name: string; mobile: string };

const templates: Record<string, string> = {
  reminder: "Hi {name}, just a quick follow-up from NEWLIFE GLOBAL! 📞 We'd love to connect with you. Are you available today?",
  motivation: "Hi {name}, 🌟 Success starts with a single step. NEWLIFE GLOBAL has helped thousands build their dream business. Let's talk about your journey!",
  offer: "Hi {name}, 🎁 Special offer from NEWLIFE GLOBAL! Join now and get exclusive starter benefits. Limited time only!",
  closing: "Hi {name}, 🤝 Ready to start? NEWLIFE GLOBAL is waiting for you. Let me help you get started today!",
};

const CrmFollowUps = () => {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ prospect_id: "", scheduled_date: "", type: "reminder", notes: "" });

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) navigate("/training/login");
  }, [user, isAdmin, loading]);

  const fetchAll = async () => {
    const [{ data: f }, { data: p }] = await Promise.all([
      supabase.from("follow_ups").select("*, prospects(name, mobile), customer_care(name, mobile)").order("scheduled_date", { ascending: true }),
      supabase.from("prospects").select("id, name, mobile").eq("converted", false),
    ]);
    if (f) setFollowUps(f as FollowUp[]);
    if (p) setProspects(p as Prospect[]);
  };

  useEffect(() => { if (user && isAdmin) fetchAll(); }, [user, isAdmin]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.prospect_id || !form.scheduled_date) { toast({ title: "Select prospect and date", variant: "destructive" }); return; }
    const existing = followUps.filter(f => f.prospect_id === form.prospect_id).length;
    const { error } = await supabase.from("follow_ups").insert({
      prospect_id: form.prospect_id, scheduled_date: form.scheduled_date,
      type: form.type, notes: form.notes || null,
      follow_up_number: existing + 1, created_by: user?.id,
    });
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Follow-up scheduled!" });
    setForm({ prospect_id: "", scheduled_date: "", type: "reminder", notes: "" });
    setShowForm(false);
    fetchAll();
  };

  const markDone = async (id: string) => {
    await supabase.from("follow_ups").update({ completed_date: new Date().toISOString().split("T")[0] }).eq("id", id);
    fetchAll();
  };

  const sendTemplate = (mobile: string, name: string, type: string) => {
    const msg = encodeURIComponent((templates[type] || templates.reminder).replace("{name}", name));
    window.open(`https://wa.me/91${mobile}?text=${msg}`, "_blank");
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center"><p>Loading...</p></div>;
  if (!user || !isAdmin) return null;

  const pending = followUps.filter(f => !f.completed_date);
  const completed = followUps.filter(f => f.completed_date);

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/crm"><Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4" /></Button></Link>
            <h1 className="font-display text-lg font-bold text-foreground">Follow-ups</h1>
          </div>
          <Button size="sm" onClick={() => setShowForm(true)}><Plus className="w-4 h-4 mr-1" /> Add</Button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {showForm && (
          <Card className="mb-6">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-base">Schedule Follow-up</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setShowForm(false)}><X className="w-4 h-4" /></Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAdd} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div><Label className="text-xs uppercase text-muted-foreground">Prospect *</Label>
                  <select value={form.prospect_id} onChange={e => setForm({...form, prospect_id: e.target.value})} required className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                    <option value="">Select</option>
                    {prospects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div><Label className="text-xs uppercase text-muted-foreground">Date *</Label><Input type="date" value={form.scheduled_date} onChange={e => setForm({...form, scheduled_date: e.target.value})} required /></div>
                <div><Label className="text-xs uppercase text-muted-foreground">Type</Label>
                  <select value={form.type} onChange={e => setForm({...form, type: e.target.value})} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                    <option value="reminder">Reminder</option><option value="motivation">Motivation</option>
                    <option value="offer">Offer</option><option value="closing">Closing</option>
                  </select>
                </div>
                <div><Label className="text-xs uppercase text-muted-foreground">Notes</Label><Input value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} /></div>
                <div className="sm:col-span-2 lg:col-span-4"><Button type="submit" className="w-full sm:w-auto">Schedule</Button></div>
              </form>
            </CardContent>
          </Card>
        )}

        <h2 className="font-display font-bold text-foreground mb-3">Pending ({pending.length})</h2>
        <div className="space-y-3 mb-8">
          {pending.map(f => {
            const contact = f.prospects || f.customer_care;
            return (
              <Card key={f.id}>
                <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-foreground text-sm">{contact?.name || "Unknown"} — Follow-up #{f.follow_up_number}</p>
                    <p className="text-xs text-muted-foreground">{format(new Date(f.scheduled_date), "dd MMM yyyy")} · {f.type}</p>
                    {f.notes && <p className="text-xs text-muted-foreground italic mt-1">{f.notes}</p>}
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    {contact && (
                      <>
                        <Button variant="outline" size="sm" className="text-xs" onClick={() => sendTemplate(contact.mobile, contact.name, "reminder")}>Reminder</Button>
                        <Button variant="outline" size="sm" className="text-xs" onClick={() => sendTemplate(contact.mobile, contact.name, "motivation")}>Motivate</Button>
                        <Button variant="outline" size="sm" className="text-xs" onClick={() => sendTemplate(contact.mobile, contact.name, "offer")}>Offer</Button>
                        <Button variant="outline" size="sm" className="text-xs" onClick={() => sendTemplate(contact.mobile, contact.name, "closing")}>Close</Button>
                      </>
                    )}
                    <Button size="sm" variant="default" onClick={() => markDone(f.id)}><CheckCircle className="w-4 h-4 mr-1" /> Done</Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {pending.length === 0 && <p className="text-center text-muted-foreground py-8">No pending follow-ups</p>}
        </div>

        <h2 className="font-display font-bold text-foreground mb-3">Completed ({completed.length})</h2>
        <div className="space-y-2">
          {completed.slice(0, 20).map(f => (
            <Card key={f.id} className="opacity-60">
              <CardContent className="p-3">
                <p className="text-sm text-foreground">{f.prospects?.name || f.customer_care?.name} — #{f.follow_up_number} · {f.type} · Done {f.completed_date}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};

export default CrmFollowUps;
