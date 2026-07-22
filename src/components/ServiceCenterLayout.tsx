import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { LayoutDashboard, KeyRound, History, LogOut, ArrowLeft, UserPlus, Wallet, Landmark, ArrowDownToLine, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import logo from "@/assets/logo.png";

const navItems = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/service-center/dashboard" },
  { label: "E-PINs", icon: KeyRound, href: "/service-center/epins" },
  { label: "Create User", icon: UserPlus, href: "/service-center/create-user" },
  { label: "Wallet", icon: Wallet, href: "/service-center/wallet" },
  { label: "Bank Details", icon: Landmark, href: "/service-center/bank" },
  { label: "Withdrawals", icon: ArrowDownToLine, href: "/service-center/withdrawals" },
  { label: "History", icon: History, href: "/service-center/history" },
  { label: "Change Password", icon: Lock, href: "/service-center/change-password" },
];

const fmt = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

const ServiceCenterLayout = ({ children }: { children: React.ReactNode }) => {
  const { user, loading, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [centerName, setCenterName] = useState("");
  const [centerId, setCenterId] = useState<string | null>(null);
  const [authorized, setAuthorized] = useState(false);
  const seenRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!loading && !user) { navigate("/service-center/login"); return; }
    if (user) {
      supabase.from("service_centers").select("id, name, status").eq("user_id", user.id).maybeSingle()
        .then(({ data }) => {
          if (!data || data.status !== "active") { signOut(); navigate("/service-center/login"); return; }
          setCenterName(data.name);
          setCenterId(data.id);
          setAuthorized(true);
        });
    }
  }, [user, loading]);

  useEffect(() => {
    if (!centerId) return;
    const channel = supabase
      .channel(`sc-withdrawals-${centerId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "service_center_withdrawal_requests", filter: `center_id=eq.${centerId}` },
        (payload) => {
          const oldRow: any = payload.old || {};
          const newRow: any = payload.new || {};
          if (oldRow.status === newRow.status) return;
          const key = `${newRow.id}:${newRow.status}`;
          if (seenRef.current.has(key)) return;
          seenRef.current.add(key);
          const amount = fmt(newRow.amount);
          if (newRow.status === "paid" || newRow.status === "approved") {
            toast.success(`Withdrawal Approved`, {
              description: `Your withdrawal of ${amount} has been approved and marked paid.`,
              action: { label: "View", onClick: () => navigate("/service-center/withdrawals") },
            });
          } else if (newRow.status === "rejected") {
            toast.error(`Withdrawal Rejected`, {
              description: `Your withdrawal of ${amount} was rejected.${newRow.admin_notes ? ` Note: ${newRow.admin_notes}` : ""}`,
              action: { label: "View", onClick: () => navigate("/service-center/withdrawals") },
            });
          }
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [centerId, navigate]);



  if (loading || !authorized) return <div className="min-h-screen flex items-center justify-center"><p>Loading...</p></div>;

  return (
    <div className="min-h-screen flex bg-background">
      <aside className="w-64 bg-card border-r border-border flex flex-col fixed h-full z-40 hidden md:flex">
        <div className="p-4 border-b border-border">
          <Link to="/service-center/dashboard" className="flex items-center gap-2">
            <img src={logo} alt="Logo" className="h-10" />
            <div>
              <p className="font-display font-bold text-sm text-foreground truncate">{centerName}</p>
              <p className="text-[10px] text-muted-foreground">Service Center</p>
            </div>
          </Link>
        </div>
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = location.pathname === item.href;
            return (
              <Link key={item.href} to={item.href}
                className={cn("flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all",
                  active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}>
                <item.icon className="w-4 h-4 flex-shrink-0" /><span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="p-3 border-t border-border space-y-1">
          <Link to="/" className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50">
            <ArrowLeft className="w-4 h-4" /> Back to Website
          </Link>
          <button onClick={async () => { await signOut(); navigate("/service-center/login"); }}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-destructive hover:bg-destructive/10 w-full">
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile header */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-50 bg-card border-b border-border">
        <div className="flex items-center justify-between px-4 py-3">
          <span className="font-bold text-sm truncate">{centerName}</span>
          <div className="flex items-center gap-2">
            {navItems.map((item) => (
              <Link key={item.href} to={item.href}
                className={cn("p-2 rounded-lg", location.pathname === item.href ? "bg-primary/10 text-primary" : "text-muted-foreground")}>
                <item.icon className="w-4 h-4" />
              </Link>
            ))}
          </div>
        </div>
      </div>

      <main className="flex-1 md:ml-64 min-h-screen">
        <div className="pt-16 md:pt-0">{children}</div>
      </main>
    </div>
  );
};

export default ServiceCenterLayout;
