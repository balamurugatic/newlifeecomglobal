import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Phone, MessageCircle, CheckCircle2, Clock, AlertCircle } from "lucide-react";

const AdminCrmFollowups = () => {
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("crm_leads")
      .select("*")
      .not("next_followup_at", "is", null)
      .neq("status", "converted")
      .neq("status", "dropped")
      .order("next_followup_at", { ascending: true })
      .limit(200);
    setLeads(data || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const now = new Date();
  const overdue = leads.filter((l) => new Date(l.next_followup_at) < now);
  const today = leads.filter((l) => {
    const d = new Date(l.next_followup_at);
    return d.toDateString() === now.toDateString() && d >= now;
  });
  const upcoming = leads.filter((l) => {
    const d = new Date(l.next_followup_at);
    return d.toDateString() !== now.toDateString() && d > now;
  });

  const complete = async (id: string) => {
    await supabase.from("crm_leads").update({
      last_contacted_at: new Date().toISOString(),
      next_followup_at: null,
      status: "contacted",
    }).eq("id", id);
    await supabase.from("crm_lead_activities").insert({ lead_id: id, type: "note", payload: { note: "Follow-up completed" } });
    toast({ title: "Marked done" });
    load();
  };

  const reschedule = async (id: string, dt: string) => {
    if (!dt) return;
    await supabase.from("crm_leads").update({ next_followup_at: new Date(dt).toISOString() }).eq("id", id);
    load();
  };

  const Section = ({ title, items, icon: Icon, color }: any) => (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <Icon className={`w-4 h-4 ${color}`} />
          <h3 className="font-semibold">{title}</h3>
          <span className="text-xs text-muted-foreground">({items.length})</span>
        </div>
        {items.length === 0 ? (
          <p className="text-xs text-muted-foreground">None.</p>
        ) : (
          <div className="space-y-2">
            {items.map((l: any) => (
              <div key={l.id} className="border rounded-lg p-3 flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[150px]">
                  <p className="font-medium text-sm">{l.name}</p>
                  <p className="text-xs text-muted-foreground">{l.mobile || l.email}</p>
                </div>
                <p className="text-xs">{new Date(l.next_followup_at).toLocaleString()}</p>
                <div className="flex gap-1">
                  {l.mobile && (
                    <>
                      <a href={`tel:${l.mobile}`}><Button size="icon" variant="outline" className="h-8 w-8"><Phone className="w-3.5 h-3.5" /></Button></a>
                      <a href={`https://wa.me/${l.mobile.replace(/\D/g, "")}`} target="_blank" rel="noreferrer"><Button size="icon" variant="outline" className="h-8 w-8"><MessageCircle className="w-3.5 h-3.5 text-emerald-600" /></Button></a>
                    </>
                  )}
                  <Input type="datetime-local" className="h-8 w-44 text-xs" onChange={(e) => reschedule(l.id, e.target.value)} />
                  <Button size="sm" onClick={() => complete(l.id)}><CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Done</Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <AdminLayout>
      <div className="p-6 max-w-5xl mx-auto space-y-4">
        <h1 className="font-display text-2xl font-bold">Follow-ups</h1>
        {loading ? <p>Loading...</p> : (
          <>
            <Section title="Overdue" items={overdue} icon={AlertCircle} color="text-red-600" />
            <Section title="Today" items={today} icon={Clock} color="text-amber-600" />
            <Section title="Upcoming" items={upcoming} icon={Clock} color="text-blue-600" />
          </>
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminCrmFollowups;
