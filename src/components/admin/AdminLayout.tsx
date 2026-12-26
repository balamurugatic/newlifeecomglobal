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
type NavGroup = { label: string; icon: any; href?: string; children?: { label: string; href: string }[] };

// Clean 10-section navigation; every existing page is kept, grouped under its section.
const navGroups: NavGroup[] = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/admin" },
  { label: "Users", icon: Users, children: [
    { label: "All Users", href: "/admin/users" },
    { label: "Permanent Delete", href: "/admin/users/permanent-delete" },
    { label: "Service Centers", href: "/admin/service-centers" },
    { label: "CRM Leads", href: "/admin/crm/leads" },
    { label: "CRM Follow-ups", href: "/admin/crm/followups" },
  ]},
  { label: "Products", icon: Package, children: [
    { label: "Products", href: "/admin/products" },
  ]},
  { label: "Orders", icon: ShoppingBag, href: "/admin/orders" },
  { label: "Packages", icon: Boxes, children: [
    { label: "Package Master", href: "/admin/packages" },
    { label: "E-PINs", href: "/admin/epins" },
    { label: "E-PIN Transfer", href: "/admin/epins/transfer" },
    { label: "E-PIN Logs", href: "/admin/epins/logs" },
  ]},
  { label: "Business / Binary", icon: TrendingUp, children: [
    { label: "Binary Tree", href: "/admin/mlm/tree" },
    { label: "Pair Matching", href: "/admin/mlm/pair-matching" },
    { label: "Weekly Position", href: "/admin/mlm/weekly-rank-report" },
    { label: "Star Bonus", href: "/admin/mlm/star-bonus" },
    { label: "PV Dashboard", href: "/admin/pv-dashboard" },
  ]},
  { label: "Commissions", icon: Percent, children: [
    { label: "Commission History", href: "/admin/reports/commission" },
    { label: "Weekly Vouchers", href: "/admin/reports/vouchers" },
    { label: "Payouts", href: "/admin/payout-management" },
    { label: "Withdrawals", href: "/admin/withdrawals" },
    { label: "Wallets", href: "/admin/repurchase-wallet" },
    { label: "Service Center Wallets", href: "/admin/service-center-wallets" },
  ]},
  { label: "KYC & Payments", icon: ShieldCheck, children: [
    { label: "KYC", href: "/admin/kyc" },
    { label: "Bank Approvals", href: "/admin/bank-approvals" },
    { label: "User Payments", href: "/admin/reports/payments" },
  ]},
  { label: "Reports", icon: BarChart3, children: [
    { label: "All Reports", href: "/admin/reports" },
    { label: "Weekly Business", href: "/admin/reports/business" },
    { label: "Withdrawal Report", href: "/admin/reports/withdrawals" },
    { label: "Finance Reconciliation", href: "/admin/reports/reconciliation" },
    { label: "Business Reports", href: "/admin/mlm/reports" },
    { label: "PV Report", href: "/admin/pv-report" },
  ]},
  { label: "Settings", icon: Settings, children: [
    { label: "Company", href: "/admin/settings" },
    { label: "Commission Settings", href: "/admin/mlm/commission" },
    { label: "Pair Matching Slabs", href: "/admin/mlm/slabs" },
    { label: "Position Settings", href: "/admin/mlm/weekly-ranks" },
    { label: "Lifetime Positions", href: "/admin/mlm/positions" },
    { label: "PV Settings", href: "/admin/pv-settings" },
    { label: "Income Plans", href: "/admin/income-plans" },
    { label: "Statement Settings", href: "/admin/statement-settings" },
    { label: "Member Notifications", href: "/admin/notifications" },
    { label: "Control Panel", href: "/admin/control-panel" },
    { label: "Home Page", href: "/admin/cms/home" },
    { label: "Pages", href: "/admin/cms/pages" },
    { label: "Gallery", href: "/admin/cms/gallery" },
    { label: "Testimonials", href: "/admin/cms/testimonials" },
    { label: "Media", href: "/admin/cms/media" },
    { label: "Daily Popups", href: "/admin/popups" },
    { label: "Training", href: "/admin/training" },
    { label: "Legal Pages", href: "/admin/legal-pages" },
    { label: "Compliance", href: "/admin/compliance" },
    { label: "2FA Security", href: "/admin/security/2fa" },
    { label: "Audit Logs", href: "/admin/security/audit" },
    { label: "IP Allowlist", href: "/admin/security/ip-allowlist" },
    { label: "Business Reset", href: "/admin/business-reset" },
  ]},
];

const allLinks: NavItem[] = navGroups.flatMap((g) =>
  g.href ? [{ label: g.label, icon: g.icon, href: g.href }] : (g.children ?? []).map((c) => ({ ...c, icon: g.icon }))
);

const isItemActive = (pathname: string, href: string) => {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(href + "/");
};

const bestMatch = (pathname: string) =>
  allLinks.filter((i) => isItemActive(pathname, i.href)).sort((a, b) => b.href.length - a.href.length)[0];

const currentTitle = (pathname: string): string => bestMatch(pathname)?.label ?? "Admin";

const SidebarNav = ({ onNavigate }: { onNavigate?: () => void }) => {
  const { pathname } = useLocation();
  const activeHref = bestMatch(pathname)?.href;
  const activeGroup = navGroups.find((g) => g.children?.some((c) => c.href === activeHref))?.label;
  const [open, setOpen] = useState<string | undefined>(activeGroup);
  useEffect(() => { if (activeGroup) setOpen(activeGroup); }, [activeGroup]);

  const base = "relative flex items-center gap-3 px-4 py-2 text-sm rounded-md transition-colors w-full";
  const on = "bg-[#F0FDF4] text-[#15803D] font-medium";
  const off = "text-[#4B5563] hover:bg-[#F9FAFB] hover:text-[#111827]";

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
        {navGroups.map((g) => {
          if (g.href) {
            const active = activeHref === g.href;
            return (
              <Link key={g.label} to={g.href} onClick={onNavigate} className={cn(base, active ? on : off)}>
                {active && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#16A34A]" />}
                <g.icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.25 : 1.75} />
                <span>{g.label}</span>
              </Link>
            );
          }
          const isOpen = open === g.label;
          const groupActive = activeGroup === g.label;
          return (
            <div key={g.label}>
              <button onClick={() => setOpen(isOpen ? undefined : g.label)} className={cn(base, groupActive ? "text-[#15803D] font-medium" : off)}>
                <g.icon className="w-[18px] h-[18px]" strokeWidth={groupActive ? 2.25 : 1.75} />
                <span className="flex-1 text-left">{g.label}</span>
                <ChevronDown className={cn("w-4 h-4 transition-transform", isOpen && "rotate-180")} />
              </button>
              {isOpen && (
                <div className="ml-6 my-0.5 border-l border-[#E5E7EB] pl-2 space-y-0.5">
                  {g.children!.map((c) => (
                    <Link key={c.href} to={c.href} onClick={onNavigate}
                      className={cn("block px-3 py-1.5 text-[13px] rounded-md", activeHref === c.href ? on : off)}>
                      {c.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );
};

const AdminSearch = () => {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const hits = q.trim() ? allLinks.filter((l) => l.label.toLowerCase().includes(q.toLowerCase())).slice(0, 8) : [];
  const go = (href: string) => { setQ(""); navigate(href); };
  return (
    <div className="relative hidden md:block">
      <div className="flex items-center gap-2 h-9 px-3 rounded-md border border-[#E5E7EB] bg-white text-[#6B7280] w-[240px]">
        <Search className="w-4 h-4" />
        <input value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && hits[0]) go(hits[0].href); if (e.key === "Escape") setQ(""); }}
          placeholder="Jump to a page…" className="flex-1 bg-transparent text-sm text-[#111827] placeholder:text-[#9CA3AF] outline-none" />
      </div>
      {hits.length > 0 && (
        <div className="absolute right-0 mt-1 w-[240px] bg-white border border-[#E5E7EB] rounded-md shadow-md py-1 z-30">
          {hits.map((h) => (
            <button key={h.href} onClick={() => go(h.href)} className="w-full text-left px-3 py-2 text-sm hover:bg-[#F9FAFB]">{h.label}</button>
          ))}
        </div>
      )}
    </div>
  );
};

const AdminLayout = ({ children, homeTheme = false }: { children: React.ReactNode; homeTheme?: boolean }) => {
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
    <div className={cn("min-h-screen flex", homeTheme ? "theme-admin-home" : "bg-[#F9FAFB] text-[#111827]")}>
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
            <AdminSearch />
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
