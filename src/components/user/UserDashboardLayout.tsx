import { Link, useLocation, useNavigate, Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, User, ShoppingBag, Users, Wallet,
  HeadphonesIcon, LogOut, ArrowLeft, ChevronRight, Menu, X,
  Network, IndianRupee, ShieldCheck, Landmark, IdCard, GraduationCap, FileText, Gift, Crown, ShoppingCart, UserPlus, Sparkles
} from "lucide-react";
import { cn } from "@/lib/utils";
import logo from "@/assets/logo.png";
import { Button } from "@/components/ui/button";

type Group = { label: string; icon: any; href?: string; children?: { label: string; href: string }[] };
const navGroups: Group[] = [
  { label: "Home", icon: LayoutDashboard, href: "/dashboard" },
  { label: "My Business", icon: Crown, children: [
    { label: "Income", href: "/dashboard/income" },
    { label: "Weekly Reports", href: "/dashboard/reports" },
    { label: "Weekly Team Report", href: "/dashboard/weekly-team-report" },
    { label: "PV History", href: "/dashboard/pv-history" },
    { label: "Create Member (E-PIN)", href: "/dashboard/create-member" },
    { label: "Training", href: "/dashboard/training" },
    { label: "AI Business Assistant", href: "/dashboard/ai-assistant" },
  ]},
  { label: "My Team", icon: Network, children: [
    { label: "My Network", href: "/dashboard/network" },
    { label: "Down Lines", href: "/dashboard/downlines" },
    { label: "Referral & Team", href: "/dashboard/referrals" },
  ]},
  { label: "Orders", icon: ShoppingBag, children: [
    { label: "Shop Products", href: "/dashboard/shop" },
    { label: "My Orders", href: "/dashboard/orders" },
    { label: "My Bills", href: "/dashboard/bills" },
  ]},
  { label: "Wallet", icon: Wallet, children: [
    { label: "Main Wallet", href: "/dashboard/wallet" },
    { label: "Payout History", href: "/dashboard/payouts" },
    { label: "Repurchase Wallet", href: "/dashboard/repurchase-wallet" },
    { label: "Wallet Shop", href: "/dashboard/repurchase-shop" },
    { label: "Affiliate Wallet", href: "/dashboard/direct-wallet" },
    { label: "Product Affiliate Wallet", href: "/dashboard/affiliate-wallet" },
    { label: "Affiliate History", href: "/dashboard/affiliate-history" },
    { label: "Affiliate Transactions", href: "/dashboard/affiliate-transactions" },
  ]},
  { label: "KYC / Bank", icon: ShieldCheck, children: [
    { label: "KYC Verification", href: "/dashboard/kyc" },
    { label: "Bank Details", href: "/dashboard/bank" },
    { label: "Seller Agreement", href: "/dashboard/agreement" },
    { label: "My Documents", href: "/dashboard/documents" },
  ]},
  { label: "Profile", icon: User, children: [
    { label: "My Profile", href: "/dashboard/profile" },
    { label: "ID Card", href: "/dashboard/id-card" },
  ]},
  { label: "Support", icon: HeadphonesIcon, href: "/dashboard/support" },
];
const allHrefs = navGroups.flatMap((g) => g.href ? [g.href] : (g.children ?? []).map((c) => c.href));
const activeHrefOf = (path: string) => allHrefs
  .filter((h) => h === path || (h !== "/dashboard" && path.startsWith(h + "/")) || (h !== "/dashboard" && path === h))
  .sort((x, y) => y.length - x.length)[0];

const GroupedNav = ({ onNavigate }: { onNavigate?: () => void }) => {
  const location = useLocation();
  const activeHref = activeHrefOf(location.pathname);
  const activeGroup = navGroups.find((g) => g.children?.some((c) => c.href === activeHref))?.label;
  const [open, setOpen] = useState<string | undefined>(activeGroup);
  useEffect(() => { if (activeGroup) setOpen(activeGroup); }, [activeGroup]);
  const row = "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all w-full";
  return (
    <>
      {navGroups.map((g) => {
        if (g.href) {
          const active = activeHref === g.href;
          return (
            <Link key={g.label} to={g.href} onClick={onNavigate}
              className={cn(row, active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-muted/50")}>
              <g.icon className="w-4 h-4 flex-shrink-0" /><span>{g.label}</span>
            </Link>
          );
        }
        const isOpen = open === g.label;
        return (
          <div key={g.label}>
            <Button variant="ghost" onClick={() => setOpen(isOpen ? undefined : g.label)}
              className={cn(row, activeGroup === g.label ? "text-primary" : "text-muted-foreground hover:text-foreground hover:bg-muted/50")}>
              <g.icon className="w-4 h-4 flex-shrink-0" /><span className="flex-1 text-left">{g.label}</span>
              <ChevronRight className={cn("w-3 h-3 transition-transform", isOpen && "rotate-90")} />
            </Button>
            {isOpen && (
              <div className="ml-5 border-l border-border pl-2 space-y-0.5 my-0.5">
                {(g.children ?? []).map((c) => (
                  <Link key={c.href} to={c.href} onClick={onNavigate}
                    className={cn("block px-3 py-1.5 rounded-md text-[13px]", activeHref === c.href ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:text-foreground hover:bg-muted/50")}>
                    {c.label}
                  </Link>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
};

const UserDashboardLayout = ({ children }: { children: React.ReactNode }) => {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const id = "newlife-member-fonts";
    if (!document.getElementById(id)) {
      const link = document.createElement("link");
      link.id = id; link.rel = "stylesheet";
      link.href = "https://fonts.googleapis.com/css2?family=Urbanist:wght@400;500;600;700;800&family=Epilogue:wght@400;500;600&display=swap";
      document.head.appendChild(link);
    }
  }, []);

  useEffect(() => {
    if (!loading && !user) navigate("/login");
  }, [user, loading]);

  if (loading) return <div className="min-h-screen flex items-center justify-center"><p className="text-muted-foreground">Loading...</p></div>;
  if (!user) return null;
  if (user.app_metadata?.must_change_password === true) {
    return <Navigate to="/change-password" replace />;
  }

  return (
    <div className="theme-member min-h-screen flex bg-background">
      {/* Sidebar - Desktop */}
      <aside className="w-64 bg-background border-r border-border flex-col fixed h-full z-40 hidden md:flex">
        <div className="p-4 border-b border-border">
          <Link to="/" className="flex items-center gap-2">
            <img src={logo} alt="NEWLIFE" className="h-12 w-12 object-contain member-logo" />
            <div>
              <p className="font-display font-bold text-lg text-primary">NEWLIFE</p>
              <p className="text-[10px] text-muted-foreground">Global Member</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          <GroupedNav />
        </nav>

        <div className="p-3 border-t border-border space-y-1">
          <Link
            to="/"
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Website
          </Link>
          <Button variant="ghost"
            onClick={() => { signOut(); navigate("/"); }}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-destructive hover:bg-destructive/10 w-full"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </Button>
        </div>
      </aside>

      {/* Mobile header */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-50 bg-card border-b border-border">
        <div className="flex items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <img src={logo} alt="NEWLIFE" className="h-9 w-9 object-contain member-logo" />
            <span className="font-display font-bold text-sm">Dashboard</span>
          </Link>
          <Button variant="ghost" size="icon" aria-label={mobileOpen ? "Close menu" : "Open menu"} onClick={() => setMobileOpen(!mobileOpen)} className="text-foreground">
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </Button>
        </div>
        {mobileOpen && (
          <div className="bg-card border-t border-border px-4 py-3 space-y-1 max-h-[80vh] overflow-y-auto">
            <GroupedNav onNavigate={() => setMobileOpen(false)} />
            <Button variant="ghost"
              onClick={() => { signOut(); navigate("/"); }}
              className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-destructive w-full"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </Button>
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
