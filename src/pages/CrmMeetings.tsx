import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Plus, X, MessageCircle, Video, MapPin, CheckCircle, XCircle, RotateCcw } from "lucide-react";
import { format } from "date-fns";

type Meeting = {
  id: string; prospect_id: string; mode: string; scheduled_at: string;
  meeting_link: string | null; location: string | null; status: string;
  notes: string | null; prospects?: { name: string; mobile: string } | null;
};

type Prospect = { id: string; name: string; mobile: string };

const CrmMeetings = () => {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ prospect_id: "", mode: "Online", scheduled_at: "", meeting_link: "", location: "", notes: "" });

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) navigate("/training/login");
  }, [user, isAdmin, loading]);

  const fetchAll = async () => {
    const [{ data: m }, { data: p }] = await Promise.all([
      supabase.from("meetings").select("*, prospects(name, mobile)").order("scheduled_at", { ascending: false }),
      supabase.from("prospects").select("id, name, mobile").eq("converted", false),
    ]);
    if (m) setMeetings(m as Meeting[]);
    if (p) setProspects(p as Prospect[]);
  };

  useEffect(() => { if (user && isAdmin) fetchAll(); }, [user, isAdmin]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.prospect_id || !form.scheduled_at) { toast({ title: "Select prospect and date/time", variant: "destructive" }); return; }
    const { error } = await supabase.from("meetings").insert({
      prospect_id: form.prospect_id, mode: form.mode, scheduled_at: form.scheduled_at,
      meeting_link: form.meeting_link || null, location: form.location || null,
      notes: form.notes || null, created_by: user?.id,
    });
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }

    // Send WhatsApp confirmation
    const prospect = prospects.find(p => p.id === form.prospect_id);
    if (prospect) {
      const msg = encodeURIComponent(`Hi ${prospect.name},\n\nYour meeting with NEWLIFE GLOBAL is confirmed!\n\n📅 ${format(new Date(form.scheduled_at), "dd MMM yyyy, hh:mm a")}\n📍 ${form.mode === "Online" ? "Online: " + (form.meeting_link || "Link will be shared") : form.location || "Office"}\n\nSee you there! 🙏`);
      window.open(`https://wa.me/91${prospect.mobile}?text=${msg}`, "_blank");
    }

    toast({ title: "Meeting scheduled!" });
    setForm({ prospect_id: "", mode: "Online", scheduled_at: "", meeting_link: "", location: "", notes: "" });
    setShowForm(false);
    fetchAll();
  };

  const updateStatus = async (id: string, status: string) => {
    await supabase.from("meetings").update({ status }).eq("id", id);
    fetchAll();
  };

  const sendReminder = (m: Meeting) => {
    const p = m.prospects;
    if (!p) return;
    const msg = encodeURIComponent(`Hi ${p.name},\n\nReminder: Your meeting with NEWLIFE GLOBAL is ${format(new Date(m.scheduled_at), "dd MMM, hh:mm a")}.\n\n${m.mode === "Online" ? "Join: " + (m.meeting_link || "Link coming soon") : "Location: " + (m.location || "Office")}\n\nPlease be on time! 🙏`);
    window.open(`https://wa.me/91${p.mobile}?text=${msg}`, "_blank");
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center"><p>Loading...</p></div>;
  if (!user || !isAdmin) return null;

  const statusIcon = (s: string) => {
    if (s === "attended") return <CheckCircle className="w-4 h-4 text-primary" />;
    if (s === "not_attended") return <XCircle className="w-4 h-4 text-destructive" />;
    if (s === "rescheduled") return <RotateCcw className="w-4 h-4 text-accent" />;
    return null;
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/crm"><Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4" /></Button></Link>
            <h1 className="font-display text-lg font-bold text-foreground">Meetings</h1>
          </div>
          <Button size="sm" onClick={() => setShowForm(true)}><Plus className="w-4 h-4 mr-1" /> Schedule</Button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {showForm && (
          <Card className="mb-6">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-base">Schedule Meeting</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setShowForm(false)}><X className="w-4 h-4" /></Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAdd} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div><Label className="text-xs uppercase text-muted-foreground">Prospect *</Label>
                  <select value={form.prospect_id} onChange={e => setForm({...form, prospect_id: e.target.value})} required className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                    <option value="">Select prospect</option>
                    {prospects.map(p => <option key={p.id} value={p.id}>{p.name} ({p.mobile})</option>)}
                  </select>
                </div>
                <div><Label className="text-xs uppercase text-muted-foreground">Mode</Label>
                  <select value={form.mode} onChange={e => setForm({...form, mode: e.target.value})} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                    <option>Online</option><option>Offline One-to-One</option>
                  </select>
                </div>
                <div><Label className="text-xs uppercase text-muted-foreground">Date & Time *</Label>
                  <Input type="datetime-local" value={form.scheduled_at} onChange={e => setForm({...form, scheduled_at: e.target.value})} required />
                </div>
                {form.mode === "Online" ? (
                  <div><Label className="text-xs uppercase text-muted-foreground">Meeting Link</Label><Input value={form.meeting_link} onChange={e => setForm({...form, meeting_link: e.target.value})} placeholder="https://meet.google.com/..." /></div>
                ) : (
                  <div><Label className="text-xs uppercase text-muted-foreground">Location</Label><Input value={form.location} onChange={e => setForm({...form, location: e.target.value})} placeholder="Office / Address" /></div>
                )}
                <div><Label className="text-xs uppercase text-muted-foreground">Notes</Label><Input value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} /></div>
                <div className="sm:col-span-2 lg:col-span-3"><Button type="submit" className="w-full sm:w-auto">Schedule Meeting</Button></div>
              </form>
            </CardContent>
          </Card>
        )}

        <div className="space-y-3">
          {meetings.map(m => (
            <Card key={m.id}>
              <CardContent className="p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                      {m.mode === "Online" ? <Video className="w-5 h-5 text-primary" /> : <MapPin className="w-5 h-5 text-primary" />}
                    </div>
                    <div>
                      <p className="font-semibold text-foreground text-sm flex items-center gap-2">
                        {m.prospects?.name || "Unknown"} {statusIcon(m.status)}
                      </p>
                      <p className="text-xs text-muted-foreground">{format(new Date(m.scheduled_at), "dd MMM yyyy, hh:mm a")} · {m.mode}</p>
                      {m.meeting_link && <p className="text-xs text-primary truncate max-w-xs">{m.meeting_link}</p>}
                      {m.location && <p className="text-xs text-muted-foreground">{m.location}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Button variant="ghost" size="sm" onClick={() => sendReminder(m)}><MessageCircle className="w-4 h-4" /></Button>
                    {m.status === "scheduled" && (
                      <>
                        <Button variant="outline" size="sm" onClick={() => updateStatus(m.id, "attended")} className="text-xs">Attended</Button>
                        <Button variant="outline" size="sm" onClick={() => updateStatus(m.id, "not_attended")} className="text-xs">No-show</Button>
                        <Button variant="outline" size="sm" onClick={() => updateStatus(m.id, "rescheduled")} className="text-xs">Reschedule</Button>
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
          {meetings.length === 0 && <p className="text-center text-muted-foreground py-12">No meetings scheduled yet</p>}
        </div>
      </div>
    </div>
  );
};

export default CrmMeetings;
