import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Users, Calendar, PhoneCall, TrendingUp, UserCheck, HeadphonesIcon, ArrowLeft, LogOut } from "lucide-react";

const CrmDashboard = () => {
  const { user, isAdmin, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    prospects: 0, meetingsToday: 0, pendingFollowUps: 0,
    conversions: 0, activeDistributors: 0, customerFollowUps: 0,
  });

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) navigate("/training/login");
  }, [user, isAdmin, loading]);

  useEffect(() => {
    if (!user || !isAdmin) return;
    const fetch = async () => {
      const today = new Date().toISOString().split("T")[0];
      const [p, m, f, c, d, cf] = await Promise.all([
        supabase.from("prospects").select("id", { count: "exact", head: true }),
        supabase.from("meetings").select("id", { count: "exact", head: true }).gte("scheduled_at", today + "T00:00:00").lte("scheduled_at", today + "T23:59:59"),
        supabase.from("follow_ups").select("id", { count: "exact", head: true }).is("completed_date", null).lte("scheduled_date", today),
        supabase.from("prospects").select("id", { count: "exact", head: true }).eq("converted", true),
        supabase.from("managed_distributors").select("id", { count: "exact", head: true }).eq("status", "Active"),
        supabase.from("follow_ups").select("id", { count: "exact", head: true }).not("customer_id", "is", null).is("completed_date", null),
      ]);
      setStats({
        prospects: p.count || 0, meetingsToday: m.count || 0,
        pendingFollowUps: f.count || 0, conversions: c.count || 0,
        activeDistributors: d.count || 0, customerFollowUps: cf.count || 0,
      });
    };
    fetch();
  }, [user, isAdmin]);

  if (loading) return <div className="min-h-screen flex items-center justify-center"><p>Loading...</p></div>;
  if (!user || !isAdmin) return null;

  const statCards = [
    { label: "Prospects", value: stats.prospects, icon: Users, color: "text-primary" },
    { label: "Meetings Today", value: stats.meetingsToday, icon: Calendar, color: "text-accent" },
    { label: "Pending Follow-ups", value: stats.pendingFollowUps, icon: PhoneCall, color: "text-destructive" },
    { label: "Conversions", value: stats.conversions, icon: TrendingUp, color: "text-primary" },
    { label: "Active Distributors", value: stats.activeDistributors, icon: UserCheck, color: "text-accent" },
    { label: "Customer Follow-ups", value: stats.customerFollowUps, icon: HeadphonesIcon, color: "text-primary" },
  ];

  const modules = [
    { label: "Prospecting", desc: "Guest pipeline board", icon: Users, href: "/crm/prospects" },
    { label: "Meetings", desc: "Schedule & track meetings", icon: Calendar, href: "/crm/meetings" },
    { label: "Follow-ups", desc: "Track all follow-ups", icon: PhoneCall, href: "/crm/follow-ups" },
    { label: "Sales Conversion", desc: "Convert & report", icon: TrendingUp, href: "/crm/conversions" },
    { label: "Distributors", desc: "Manage distributors", icon: UserCheck, href: "/crm/distributors" },
    { label: "Customer Care", desc: "Support & complaints", icon: HeadphonesIcon, href: "/crm/customers" },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/admin"><Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4" /></Button></Link>
            <h1 className="font-display text-lg font-bold text-foreground">CRM Dashboard</h1>
          </div>
          <Button variant="ghost" size="sm" onClick={() => { signOut(); navigate("/"); }}>
            <LogOut className="w-4 h-4 mr-1" /> Logout
          </Button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {statCards.map((s) => (
            <Card key={s.label} className="bg-card">
              <CardContent className="p-4">
                <div className="flex flex-col items-center text-center gap-2">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <s.icon className={`w-5 h-5 ${s.color}`} />
                  </div>
                  <p className="text-2xl font-bold text-foreground">{s.value}</p>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div>
          <h2 className="font-display text-xl font-bold text-foreground mb-4">CRM Modules</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {modules.map((m) => (
              <Link key={m.label} to={m.href}>
                <Card className="bg-card hover:shadow-md transition-all hover:-translate-y-0.5 cursor-pointer h-full">
                  <CardContent className="p-6 flex items-start gap-4">
                    <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <m.icon className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-display font-bold text-foreground text-sm">{m.label}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{m.desc}</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CrmDashboard;
