import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Package, FileText, BarChart3, UserCheck, Receipt, ArrowLeft } from "lucide-react";

const modules = [
  { title: "Customers", desc: "Manage customer database", icon: Users, path: "/billing/customers", color: "bg-primary" },
  { title: "Products", desc: "Products with HSN & GST", icon: Package, path: "/billing/products", color: "bg-accent" },
  { title: "Create Invoice", desc: "Generate GST invoice", icon: FileText, path: "/billing/invoice/new", color: "bg-primary" },
  { title: "Invoices", desc: "View all invoices", icon: Receipt, path: "/billing/invoices", color: "bg-accent" },
  { title: "Sales Reports", desc: "Daily/monthly reports", icon: BarChart3, path: "/billing/reports", color: "bg-primary" },
  { title: "Employees", desc: "Manage employees", icon: UserCheck, path: "/billing/employees", color: "bg-accent" },
  { title: "Payslips", desc: "Generate payslips", icon: Receipt, path: "/billing/payslips", color: "bg-primary" },
];

const BillingDashboard = () => {
  const { user, loading, isAdmin } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) navigate("/training/login");
  }, [user, loading, navigate]);

  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div>;

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border px-4 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-xl font-bold font-[var(--font-display)] text-foreground">GST Billing & Payslip</h1>
              <p className="text-sm text-muted-foreground">NEWLIFE GLOBAL E-COMMERCE PVT LTD</p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-4 md:p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {modules.map((m) => (
            <Card key={m.path} className="cursor-pointer hover:shadow-lg transition-shadow border-border" onClick={() => navigate(m.path)}>
              <CardHeader className="pb-2">
                <div className={`w-10 h-10 rounded-lg ${m.color} text-primary-foreground flex items-center justify-center mb-2`}>
                  <m.icon className="h-5 w-5" />
                </div>
                <CardTitle className="text-lg">{m.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{m.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </main>
    </div>
  );
};

export default BillingDashboard;
