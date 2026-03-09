import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import { Users, UserPlus, Package, FileText, Receipt, Settings, Award, BookOpen, ShoppingBag, ClipboardList, BarChart3, Home, Image, Video, FolderOpen } from "lucide-react";

const AdminDashboard = () => {
  const { user, isAdmin, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({ totalLeads: 0, todayLeads: 0, totalProducts: 0, totalInvoices: 0, totalEmployees: 0 });

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) navigate("/training/login");
  }, [user, isAdmin, loading]);

  useEffect(() => {
    if (!user || !isAdmin) return;
    const fetchStats = async () => {
      const today = new Date().toISOString().split("T")[0];
      const [leads, todayL, prods, invs, emps] = await Promise.all([
        supabase.from("distributor_leads").select("id", { count: "exact", head: true }),
        supabase.from("distributor_leads").select("id", { count: "exact", head: true }).gte("created_at", today),
        supabase.from("products").select("id", { count: "exact", head: true }),
        supabase.from("invoices").select("id", { count: "exact", head: true }),
        supabase.from("employees").select("id", { count: "exact", head: true }),
      ]);
      setStats({
        totalLeads: leads.count || 0,
        todayLeads: todayL.count || 0,
        totalProducts: prods.count || 0,
        totalInvoices: invs.count || 0,
        totalEmployees: emps.count || 0,
      });
    };
    fetchStats();
  }, [user, isAdmin]);

  if (loading) return <div className="min-h-screen flex items-center justify-center"><p>Loading...</p></div>;
  if (!user || !isAdmin) return null;

  const statCards = [
    { label: "Total Leads", value: stats.totalLeads, icon: Users, color: "text-primary" },
    { label: "Today Leads", value: stats.todayLeads, icon: UserPlus, color: "text-accent" },
    { label: "Products", value: stats.totalProducts, icon: Package, color: "text-primary" },
    { label: "Invoices", value: stats.totalInvoices, icon: FileText, color: "text-accent" },
    { label: "Employees", value: stats.totalEmployees, icon: Users, color: "text-primary" },
  ];

  const modules = [
    { label: "Home Page CMS", desc: "Edit hero, toggle sections", icon: Home, href: "/admin/cms/home" },
    { label: "Page Editor", desc: "Edit About, Contact & more", icon: FileText, href: "/admin/cms/pages" },
    { label: "Training Gallery", desc: "Manage gallery images", icon: Image, href: "/admin/cms/gallery" },
    { label: "Testimonial Videos", desc: "Manage video testimonials", icon: Video, href: "/admin/cms/testimonials" },
    { label: "Leads Management", desc: "View & export distributor leads", icon: ClipboardList, href: "/admin/leads" },
    { label: "GST Billing", desc: "Invoicing & customer management", icon: Receipt, href: "/billing" },
    { label: "Sales Reports", desc: "Daily & monthly reports", icon: FileText, href: "/billing/reports" },
    { label: "Payslips", desc: "Employee salary management", icon: ShoppingBag, href: "/billing/payslips" },
    { label: "Training Portal", desc: "Manage training content", icon: BookOpen, href: "/training/admin" },
    { label: "CRM System", desc: "Prospects, meetings & follow-ups", icon: BarChart3, href: "/crm" },
    { label: "Media Library", desc: "Upload & manage files", icon: FolderOpen, href: "/admin/cms/media" },
    { label: "Products", desc: "Manage product catalogue", icon: Package, href: "/billing/products" },
    { label: "Settings", desc: "Company settings", icon: Settings, href: "/admin/settings" },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/"><Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4" /></Button></Link>
            <h1 className="font-display text-lg font-bold text-foreground">Admin Dashboard</h1>
          </div>
          <Button variant="ghost" size="sm" onClick={() => { signOut(); navigate("/"); }}>
            <LogOut className="w-4 h-4 mr-1" /> Logout
          </Button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {statCards.map((s) => (
            <Card key={s.label} className="bg-card">
              <CardContent className="p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <s.icon className={`w-5 h-5 ${s.color}`} />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">{s.value}</p>
                    <p className="text-xs text-muted-foreground">{s.label}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Modules */}
        <div>
          <h2 className="font-display text-xl font-bold text-foreground mb-4">Quick Access</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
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

export default AdminDashboard;
