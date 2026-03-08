import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, TrendingUp, Users, Calendar, Percent } from "lucide-react";

type Prospect = {
  id: string; name: string; mobile: string; city: string | null;
  converted: boolean; created_at: string; interest_level: string;
};

const CrmConversions = () => {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [meetings, setMeetings] = useState<number>(0);
  const [convertForm, setConvertForm] = useState<string | null>(null);
  const [form, setForm] = useState({ sponsor_name: "", starter_package: "" });

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) navigate("/training/login");
  }, [user, isAdmin, loading]);

  const fetchAll = async () => {
    const [{ data: p }, { count: mc }] = await Promise.all([
      supabase.from("prospects").select("*").order("created_at", { ascending: false }),
      supabase.from("meetings").select("id", { count: "exact", head: true }),
    ]);
    if (p) setProspects(p as Prospect[]);
    setMeetings(mc || 0);
  };

  useEffect(() => { if (user && isAdmin) fetchAll(); }, [user, isAdmin]);

  const convertProspect = async (prospectId: string) => {
    const prospect = prospects.find(p => p.id === prospectId);
    if (!prospect) return;

    // Mark as converted
    await supabase.from("prospects").update({ converted: true, status: "converted" }).eq("id", prospectId);

    // Create managed distributor
    const { error } = await supabase.from("managed_distributors").insert({
      name: prospect.name, mobile: prospect.mobile, city: prospect.city,
      sponsor_name: form.sponsor_name || null, starter_package: form.starter_package || null,
      prospect_id: prospectId, created_by: user?.id,
    });

    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    toast({ title: `${prospect.name} converted to Distributor!` });
    setConvertForm(null);
    setForm({ sponsor_name: "", starter_package: "" });
    fetchAll();
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center"><p>Loading...</p></div>;
  if (!user || !isAdmin) return null;

  const total = prospects.length;
  const converted = prospects.filter(p => p.converted).length;
  const closingPct = total > 0 ? ((converted / total) * 100).toFixed(1) : "0";
  const unconverted = prospects.filter(p => !p.converted);

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center gap-3">
          <Link to="/crm"><Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4" /></Button></Link>
          <h1 className="font-display text-lg font-bold text-foreground">Sales Conversion</h1>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Total Guests", value: total, icon: Users },
            { label: "Meetings Done", value: meetings, icon: Calendar },
            { label: "Conversions", value: converted, icon: TrendingUp },
            { label: "Closing %", value: closingPct + "%", icon: Percent },
          ].map(s => (
            <Card key={s.label}><CardContent className="p-5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center"><s.icon className="w-5 h-5 text-primary" /></div>
              <div><p className="text-2xl font-bold text-foreground">{s.value}</p><p className="text-xs text-muted-foreground">{s.label}</p></div>
            </CardContent></Card>
          ))}
        </div>

        <div>
          <h2 className="font-display font-bold text-foreground mb-4">Ready to Convert ({unconverted.length})</h2>
          <div className="space-y-3">
            {unconverted.map(p => (
              <Card key={p.id}>
                <CardContent className="p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-foreground text-sm">{p.name}</p>
                      <p className="text-xs text-muted-foreground">{p.mobile} · {p.city || "—"} · {p.interest_level}</p>
                    </div>
                    {convertForm === p.id ? (
                      <div className="flex items-end gap-2 flex-wrap">
                        <div><Label className="text-xs">Sponsor</Label><Input value={form.sponsor_name} onChange={e => setForm({...form, sponsor_name: e.target.value})} className="h-8 w-32" /></div>
                        <div><Label className="text-xs">Package</Label><Input value={form.starter_package} onChange={e => setForm({...form, starter_package: e.target.value})} className="h-8 w-32" /></div>
                        <Button size="sm" onClick={() => convertProspect(p.id)}>Convert</Button>
                        <Button size="sm" variant="ghost" onClick={() => setConvertForm(null)}>Cancel</Button>
                      </div>
                    ) : (
                      <Button size="sm" onClick={() => setConvertForm(p.id)}><TrendingUp className="w-4 h-4 mr-1" /> Convert</Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
            {unconverted.length === 0 && <p className="text-center text-muted-foreground py-8">All prospects converted!</p>}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CrmConversions;
