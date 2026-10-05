import { Link, useLocation, useNavigate, Outlet } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, User, ShoppingBag, Users, Wallet,
  HeadphonesIcon, LogOut, ArrowLeft, ChevronRight, Menu, X,
  Network, IndianRupee, ShieldCheck, Landmark, IdCard, GraduationCap, FileText, Gift, Crown, ShoppingCart, UserPlus, Sparkles
} from "lucide-react";
import { cn } from "@/lib/utils";
import logo from "@/assets/logo.png";

const navItems = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/dashboard" },
  { label: "AI Business Assistant", icon: Sparkles, href: "/dashboard/ai-assistant" },
  { label: "My Profile", icon: User, href: "/dashboard/profile" },
  { label: "KYC Verification", icon: ShieldCheck, href: "/dashboard/kyc" },
  { label: "Seller Agreement", icon: FileText, href: "/dashboard/agreement" },
  { label: "Bank Details", icon: Landmark, href: "/dashboard/bank" },
  { label: "ID Card", icon: IdCard, href: "/dashboard/id-card" },
  { label: "Create Member (E-PIN)", icon: UserPlus, href: "/dashboard/create-member" },
  { label: "Shop Products", icon: ShoppingBag, href: "/dashboard/shop" },
  { label: "My Orders", icon: ShoppingBag, href: "/dashboard/orders" },
  { label: "My Network", icon: Network, href: "/dashboard/network" },
  { label: "Down Lines", icon: Users, href: "/dashboard/downlines" },
  { label: "Referral & Team", icon: Users, href: "/dashboard/referrals" },
  { label: "Income", icon: IndianRupee, href: "/dashboard/income" },
  { label: "PV / BV History", icon: Network, href: "/dashboard/pv-history" },
  { label: "Wallet", icon: Wallet, href: "/dashboard/wallet" },
  { label: "Affiliate Wallet", icon: Gift, href: "/dashboard/direct-wallet" },
  { label: "Product Affiliate Wallet", icon: Gift, href: "/dashboard/affiliate-wallet" },
  { label: "Affiliate History", icon: IndianRupee, href: "/dashboard/affiliate-history" },
  { label: "Repurchase Wallet", icon: ShoppingCart, href: "/dashboard/repurchase-wallet" },
  { label: "Wallet Shop", icon: ShoppingBag, href: "/dashboard/repurchase-shop" },
  { label: "Affiliate Transactions", icon: IndianRupee, href: "/dashboard/affiliate-transactions" },
  { label: "Payout History", icon: IndianRupee, href: "/dashboard/payouts" },
  { label: "Weekly Reports", icon: Crown, href: "/dashboard/reports" },
  { label: "Weekly Team Report", icon: Users, href: "/dashboard/weekly-team-report" },
  { label: "Training", icon: GraduationCap, href: "/dashboard/training" },
  { label: "My Bills", icon: FileText, href: "/dashboard/bills" },
  { label: "My Documents", icon: FileText, href: "/dashboard/documents" },
  { label: "Support", icon: HeadphonesIcon, href: "/dashboard/support" },
];

const UserDashboardLayout = ({ children }: { children: React.ReactNode }) => {
  const { user, loading, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate("/login");
  }, [user, loading]);

  if (loading) return <div className="min-h-screen flex items-center justify-center"><p className="text-muted-foreground">Loading...</p></div>;
  if (!user) return null;

  return (
    <div className="min-h-screen flex bg-background">
      {/* Sidebar - Desktop */}
      <aside className="w-64 bg-card border-r border-border flex-col fixed h-full z-40 hidden md:flex">
        <div className="p-4 border-b border-border">
          <Link to="/" className="flex items-center gap-2">
            <img src={logo} alt="NEWLIFE" className="h-10" />
            <div>
              <p className="font-display font-bold text-sm text-foreground">NEWLIFE</p>
              <p className="text-[10px] text-muted-foreground">User Dashboard</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = location.pathname === item.href ||
              (item.href !== "/dashboard" && location.pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                to={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all",
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                <item.icon className="w-4 h-4 flex-shrink-0" />
                <span>{item.label}</span>
                {active && <ChevronRight className="w-3 h-3 ml-auto" />}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-border space-y-1">
          <Link
            to="/"
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Website
          </Link>
          <button
            onClick={() => { signOut(); navigate("/"); }}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-destructive hover:bg-destructive/10 w-full"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile header */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-50 bg-card border-b border-border">
        <div className="flex items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <img src={logo} alt="NEWLIFE" className="h-8" />
            <span className="font-display font-bold text-sm">Dashboard</span>
          </Link>
          <button onClick={() => setMobileOpen(!mobileOpen)} className="text-foreground">
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
        {mobileOpen && (
          <div className="bg-card border-t border-border px-4 py-3 space-y-1">
            {navItems.map((item) => {
              const active = location.pathname === item.href;
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium",
                    active ? "bg-primary/10 text-primary" : "text-muted-foreground"
                  )}
                >
                  <item.icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <button
              onClick={() => { signOut(); navigate("/"); }}
              className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-destructive w-full"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </div>
        )}
      </div>

      {/* Main content */}
      <main className="flex-1 md:ml-64 min-h-screen">
        <div className="pt-16 md:pt-0">
          {children}
        </div>
      </main>
    </div>
  );
};

export default UserDashboardLayout;
