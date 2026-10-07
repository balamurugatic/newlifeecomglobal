import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, Package, Boxes, Sliders, Percent, TrendingUp,
  Users, ShoppingBag, Wallet, Banknote, BarChart3, ShieldCheck, Settings, KeyRound,
  Menu, X, LogOut, ChevronDown, Search, Bell, MoreHorizontal,
} from "lucide-react";
import { cn } from "@/lib/utils";
import logo from "@/assets/logo.png";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";

type NavItem = { label: string; icon: any; href: string };

const primaryNav: NavItem[] = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/admin" },
  { label: "Products", icon: Package, href: "/admin/products" },
  { label: "Package Master", icon: Boxes, href: "/admin/packages" },
  { label: "E-PINs", icon: KeyRound, href: "/admin/epins" },
  { label: "E-PIN Transfer", icon: ShieldCheck, href: "/admin/epins/transfer" },
  { label: "Users", icon: Users, href: "/admin/users" },
  { label: "Orders", icon: ShoppingBag, href: "/admin/orders" },
  { label: "Wallet", icon: Wallet, href: "/admin/repurchase-wallet" },
  { label: "Withdrawals", icon: Banknote, href: "/admin/withdrawals" },
  { label: "Reports", icon: BarChart3, href: "/admin/reports" },
  { label: "Settings", icon: Settings, href: "/admin/settings" },
];

const financeNav: NavItem[] = [
  { label: "Weekly Business Report", icon: BarChart3, href: "/admin/reports/business" },
  { label: "Commission Report", icon: Percent, href: "/admin/reports/commission" },
  { label: "User Payment Report", icon: Banknote, href: "/admin/reports/payments" },
  { label: "Withdrawal Report", icon: Wallet, href: "/admin/reports/withdrawals" },
  { label: "Finance Reconciliation", icon: ShieldCheck, href: "/admin/reports/reconciliation" },
  { label: "Weekly Payout Cycle", icon: Banknote, href: "/admin/payout-management" },
];


const moreNav: NavItem[] = [
  ...financeNav,
  { label: "PV Settings", icon: Sliders, href: "/admin/pv-settings" },
  { label: "Commission Settings", icon: Percent, href: "/admin/mlm/commission" },
  { label: "Income Plans", icon: TrendingUp, href: "/admin/income-plans" },
  { label: "KYC", icon: ShieldCheck, href: "/admin/kyc" },
  { label: "MLM Tree", icon: Users, href: "/admin/mlm/tree" },
  { label: "Positions / Ranks", icon: Users, href: "/admin/mlm/positions" },
  { label: "Pair Matching Slabs", icon: Sliders, href: "/admin/mlm/slabs" },
  { label: "MLM Reports", icon: BarChart3, href: "/admin/mlm/reports" },
  { label: "Pair Matching Report", icon: BarChart3, href: "/admin/mlm/pair-matching" },
  { label: "Star Bonus Report", icon: BarChart3, href: "/admin/mlm/star-bonus" },
  { label: "Weekly Position Settings", icon: Sliders, href: "/admin/mlm/weekly-ranks" },
  { label: "Weekly Position Report", icon: BarChart3, href: "/admin/mlm/weekly-rank-report" },
  { label: "PV Dashboard", icon: BarChart3, href: "/admin/pv-dashboard" },
  { label: "PV Report", icon: BarChart3, href: "/admin/pv-report" },
  { label: "Control Panel", icon: Sliders, href: "/admin/control-panel" },
  
  { label: "Affiliate Settings", icon: Percent, href: "/admin/affiliate-settings" },
  { label: "Bank Approvals", icon: Banknote, href: "/admin/bank-approvals" },
  { label: "Statement Settings", icon: Settings, href: "/admin/statement-settings" },
  { label: "Service Centers", icon: Users, href: "/admin/service-centers" },
  { label: "SC Wallets / Withdrawals", icon: Wallet, href: "/admin/service-center-wallets" },
  { label: "E-PIN Logs", icon: ShieldCheck, href: "/admin/epins/logs" },
  { label: "Training", icon: BarChart3, href: "/admin/training" },
  { label: "Home Page (CMS)", icon: Settings, href: "/admin/cms/home" },
  { label: "Pages (CMS)", icon: Settings, href: "/admin/cms/pages" },
  { label: "Legal Pages", icon: ShieldCheck, href: "/admin/legal-pages" },
  { label: "Compliance", icon: ShieldCheck, href: "/admin/compliance" },
  { label: "Gallery", icon: Settings, href: "/admin/cms/gallery" },
  { label: "Testimonials", icon: Settings, href: "/admin/cms/testimonials" },
  { label: "Media", icon: Settings, href: "/admin/cms/media" },
  { label: "Daily Popups", icon: Settings, href: "/admin/popups" },
  { label: "CRM Leads", icon: Users, href: "/admin/crm/leads" },
  { label: "CRM Follow-ups", icon: Users, href: "/admin/crm/followups" },
  { label: "2FA Security", icon: ShieldCheck, href: "/admin/security/2fa" },
  { label: "Audit Logs", icon: ShieldCheck, href: "/admin/security/audit" },
  { label: "IP Allowlist", icon: ShieldCheck, href: "/admin/security/ip-allowlist" },
  { label: "Business Reset", icon: ShieldCheck, href: "/admin/business-reset" },
];

const isItemActive = (pathname: string, href: string) => {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(href + "/");
};

const currentTitle = (pathname: string): string => {
  const all = [...primaryNav, ...moreNav];
  const match = all
    .filter((i) => isItemActive(pathname, i.href))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return match?.label ?? "Admin";
};

const SidebarNav = ({ onNavigate }: { onNavigate?: () => void }) => {
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(() => moreNav.some((i) => isItemActive(pathname, i.href)));

  const renderItem = (item: NavItem) => {
    const active = isItemActive(pathname, item.href);
    return (
      <Link
        key={item.href}
        to={item.href}
        onClick={onNavigate}
        className={cn(
          "relative flex items-center gap-3 px-4 py-2 text-sm rounded-md transition-colors",
          active
            ? "bg-[#F0FDF4] text-[#15803D] font-medium"
            : "text-[#4B5563] hover:bg-[#F9FAFB] hover:text-[#111827]"
        )}
      >
        {active && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#16A34A]" />}
        <item.icon className="w-[18px] h-[18px] flex-shrink-0" strokeWidth={active ? 2.25 : 1.75} />
        <span className="truncate">{item.label}</span>
      </Link>
    );
  };

  return (
    <div className="flex flex-col h-full bg-white">
      <div className="h-14 px-5 flex items-center gap-2 border-b border-[#E5E7EB]">
        <img src={logo} alt="NEWLIFE" className="h-8 w-8 object-contain" />
        <div className="leading-tight">
          <p className="text-sm font-semibold text-[#111827]">NEWLIFE</p>
          <p className="text-[10px] text-[#6B7280]">Admin Panel</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
        {primaryNav.map(renderItem)}

        <button
          onClick={() => setMoreOpen((v) => !v)}
          className="w-full mt-2 flex items-center gap-3 px-4 py-2 text-sm rounded-md text-[#4B5563] hover:bg-[#F9FAFB]"
        >
          <MoreHorizontal className="w-[18px] h-[18px]" strokeWidth={1.75} />
          <span className="flex-1 text-left">More</span>
          <ChevronDown className={cn("w-4 h-4 transition-transform", moreOpen && "rotate-180")} />
        </button>
        {moreOpen && <div className="mt-1 space-y-0.5">{moreNav.map(renderItem)}</div>}
      </nav>
    </div>
  );
};

const AdminLayout = ({ children }: { children: React.ReactNode }) => {
  const { user, isAdmin, loading, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) navigate("/admin/login");
  }, [user, isAdmin, loading]);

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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F9FAFB]">
        <div className="h-8 w-8 rounded-full border-2 border-[#16A34A]/30 border-t-[#16A34A] animate-spin" />
      </div>
    );
  }
  if (!user || !isAdmin) return null;

  const title = currentTitle(location.pathname);
  const email = user.email ?? "";
  const initial = (email[0] || "A").toUpperCase();

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-[#111827] flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-[240px] border-r border-[#E5E7EB] z-30">
        <SidebarNav />
      </aside>

      {/* Mobile drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="p-0 w-[260px] bg-white">
          <SidebarNav onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex-1 lg:ml-[240px] flex flex-col min-h-screen">
        {/* Top header */}
        <header className="h-14 bg-white border-b border-[#E5E7EB] flex items-center px-4 lg:px-6 gap-3 sticky top-0 z-20">
          <button
            className="lg:hidden p-2 -ml-2 rounded-md hover:bg-[#F9FAFB]"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <h1 className="text-[15px] font-semibold text-[#111827] truncate">{title}</h1>

          <div className="ml-auto flex items-center gap-2">
            <div className="hidden md:flex items-center gap-2 h-9 px-3 rounded-md border border-[#E5E7EB] bg-white text-[#6B7280] w-[240px]">
              <Search className="w-4 h-4" />
              <input
                placeholder="Search…"
                className="flex-1 bg-transparent text-sm text-[#111827] placeholder:text-[#9CA3AF] outline-none"
              />
            </div>
            <button className="p-2 rounded-md hover:bg-[#F9FAFB] text-[#6B7280]" aria-label="Notifications">
              <Bell className="w-5 h-5" />
            </button>
            <div className="relative">
              <button
                onClick={() => setProfileOpen((v) => !v)}
                className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-md hover:bg-[#F9FAFB]"
              >
                <span className="w-8 h-8 rounded-full bg-[#16A34A] text-white text-sm font-semibold flex items-center justify-center">
                  {initial}
                </span>
                <ChevronDown className="w-4 h-4 text-[#6B7280] hidden sm:block" />
              </button>
              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setProfileOpen(false)} />
                  <div className="absolute right-0 mt-2 w-56 bg-white border border-[#E5E7EB] rounded-md shadow-md py-1 z-20">
                    <div className="px-3 py-2 border-b border-[#E5E7EB]">
                      <p className="text-xs text-[#6B7280]">Signed in as</p>
                      <p className="text-sm font-medium truncate">{email}</p>
                    </div>
                    <Link to="/" className="block px-3 py-2 text-sm hover:bg-[#F9FAFB]">View Website</Link>
                    <Link to="/admin/settings" className="block px-3 py-2 text-sm hover:bg-[#F9FAFB]">Settings</Link>
                    <button
                      onClick={async () => { await signOut(); navigate("/admin/login"); }}
                      className="w-full text-left flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                    >
                      <LogOut className="w-4 h-4" /> Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
