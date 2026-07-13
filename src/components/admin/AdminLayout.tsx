import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect } from "react";
import {
  LayoutDashboard, Home, FileText, Image, Video, Package,
  FolderOpen, Settings, LogOut, ArrowLeft, ChevronRight,
  Users, Network, Wallet, ShoppingBag, Sliders, KeyRound,
  Building2, Send, History, ShieldCheck, Landmark, GraduationCap, Sparkles, Boxes, Gift, Crown, ScrollText, Phone, Lock, BarChart3
} from "lucide-react";
import { cn } from "@/lib/utils";
import logo from "@/assets/logo.png";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { supabase } from "@/integrations/supabase/client";

const navItems = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/admin" },
  { label: "User Management", icon: Users, href: "/admin/users" },
  { label: "Trash", icon: Users, href: "/admin/users/trash" },
  { label: "KYC Approvals", icon: ShieldCheck, href: "/admin/kyc" },
  { label: "Bank Approvals", icon: Landmark, href: "/admin/bank-approvals" },
  { label: "MLM Network", icon: Network, href: "/admin/mlm/tree" },
  { label: "Packages (MLM)", icon: Boxes, href: "/admin/mlm/packages" },
  { label: "Positions / Ranks", icon: Crown, href: "/admin/mlm/positions" },
  { label: "Pair Matching Slabs", icon: Sliders, href: "/admin/mlm/slabs" },
  { label: "Commission Settings", icon: Settings, href: "/admin/mlm/commission" },
  { label: "MLM Reports", icon: Crown, href: "/admin/mlm/reports" },
  
  { label: "Pair Matching Report", icon: BarChart3, href: "/admin/mlm/pair-matching" },
  { label: "Control Panel", icon: Sliders, href: "/admin/control-panel" },
  { label: "Orders", icon: ShoppingBag, href: "/admin/orders" },
  { label: "Payouts", icon: Wallet, href: "/admin/payouts" },
  { label: "Payout Requests", icon: Wallet, href: "/admin/payout-management" },
  { label: "Direct Referral", icon: Gift, href: "/admin/direct-referral" },
  { label: "Repurchase Wallet", icon: Wallet, href: "/admin/repurchase-wallet" },
  { label: "Affiliate Settings", icon: Gift, href: "/admin/affiliate-settings" },
  
  { label: "Reports Center", icon: Crown, href: "/admin/reports" },
  { label: "Statement Settings", icon: ScrollText, href: "/admin/statement-settings" },
  { label: "Verification Audit", icon: ScrollText, href: "/admin/verification-audit" },
  { label: "PV / BV History", icon: Crown, href: "/admin/pv-history" },
  { label: "Service Centers", icon: Building2, href: "/admin/service-centers" },
  { label: "SC Wallets / Withdrawals", icon: Wallet, href: "/admin/service-center-wallets" },
  { label: "E-PINs", icon: KeyRound, href: "/admin/epins" },
  { label: "E-PIN Transfer", icon: Send, href: "/admin/epins/transfer" },
  { label: "E-PIN Logs", icon: History, href: "/admin/epins/logs" },
  { label: "Training", icon: GraduationCap, href: "/admin/training" },
  { label: "Home Page", icon: Home, href: "/admin/cms/home" },
  { label: "Pages", icon: FileText, href: "/admin/cms/pages" },
  { label: "Products", icon: Package, href: "/billing/products" },
  { label: "Packages", icon: Boxes, href: "/admin/packages" },
  { label: "Gallery", icon: Image, href: "/admin/cms/gallery" },
  { label: "Testimonials", icon: Video, href: "/admin/cms/testimonials" },
  { label: "Media", icon: FolderOpen, href: "/admin/cms/media" },
  { label: "Daily Popups", icon: Sparkles, href: "/admin/popups" },
  { label: "CRM Leads", icon: Phone, href: "/admin/crm/leads" },
  { label: "Follow-ups", icon: Phone, href: "/admin/crm/followups" },
  { label: "2FA Security", icon: Lock, href: "/admin/security/2fa" },
  { label: "Audit Logs", icon: ScrollText, href: "/admin/security/audit" },
  { label: "IP Allowlist", icon: ShieldCheck, href: "/admin/security/ip-allowlist" },
  { label: "Business Reset", icon: ShieldCheck, href: "/admin/business-reset" },
  { label: "Settings", icon: Settings, href: "/admin/settings" },
];

const AdminLayout = ({ children }: { children: React.ReactNode }) => {
  const { user, isAdmin, loading, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) navigate("/admin/login");
  }, [user, isAdmin, loading]);

  // 2FA gate
  useEffect(() => {
    (async () => {
      if (!user || !isAdmin) return;
      if (location.pathname === "/admin/2fa-challenge") return;
      const { data } = await supabase.from("admin_2fa").select("enabled").eq("user_id", user.id).maybeSingle();
      if (!data?.enabled) return;
      const passed = Number(sessionStorage.getItem("admin_2fa_passed_at") || 0);
      const fresh = Date.now() - passed < 12 * 60 * 60 * 1000;
      if (!fresh) navigate("/admin/2fa-challenge");
    })();
  }, [user, isAdmin, location.pathname, navigate]);

  if (loading) return <div className="min-h-screen flex items-center justify-center"><p>Loading...</p></div>;
  if (!user || !isAdmin) return null;

  return (
    <div className="min-h-screen flex bg-background">
      {/* Sidebar */}
      <aside className="w-64 bg-card border-r border-border flex flex-col fixed h-full z-40 hidden md:flex">
        <div className="p-4 border-b border-border">
          <Link to="/" className="flex items-center gap-2">
            <img src={logo} alt="NEWLIFE" className="h-10" />
            <div>
              <p className="font-display font-bold text-sm text-foreground">NEWLIFE CMS</p>
              <p className="text-[10px] text-muted-foreground">Content Management</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = location.pathname === item.href || 
              (item.href !== "/admin" && location.pathname.startsWith(item.href));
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
          <div className="flex items-center justify-between px-1">
            <span className="text-xs text-muted-foreground">Language</span>
            <LanguageSwitcher compact />
          </div>
          <Link
            to="/"
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50"
          >
            <ArrowLeft className="w-4 h-4" /> View Website
          </Link>
          <button
            onClick={async () => { await signOut(); navigate("/admin/login"); }}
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
            <span className="font-display font-bold text-sm">CMS</span>
          </Link>
          <div className="flex items-center gap-2 overflow-x-auto">
            {navItems.slice(0, 5).map((item) => {
              const active = location.pathname === item.href;
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  className={cn(
                    "p-2 rounded-lg",
                    active ? "bg-primary/10 text-primary" : "text-muted-foreground"
                  )}
                >
                  <item.icon className="w-4 h-4" />
                </Link>
              );
            })}
          </div>
        </div>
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

export default AdminLayout;
