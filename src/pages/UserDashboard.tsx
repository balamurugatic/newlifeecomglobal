import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { Button } from "@/components/ui/button";
import StatusBadge from "@/components/user/StatusBadge";
import AffiliateLinkCard from "@/components/user/AffiliateLinkCard";
import RepurchaseWalletCard from "@/components/user/RepurchaseWalletCard";
import PvSummaryCard from "@/components/user/PvSummaryCard";
import StarBonusCard from "@/components/user/StarBonusCard";
import WeeklyPositionCard from "@/components/user/WeeklyPositionCard";

import { ShoppingBag, Users, Wallet, HeadphonesIcon, User, Package, ShieldCheck, Landmark, IdCard, AlertCircle, TrendingUp, Crown, FileText, Receipt, ArrowUpRight } from "lucide-react";

const UserDashboard = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [member, setMember] = useState<any>(null);
  const [sponsorCode, setSponsorCode] = useState<string>("");
  const [kycStatus, setKycStatus] = useState<string>("not_submitted");
  const [bankStatus, setBankStatus] = useState<string>("not_submitted");
  const [referralBonus, setReferralBonus] = useState<{ total: number; count: number }>({ total: 0, count: 0 });

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [{ data: p }, { data: m }, { data: k }, { data: b }] = await Promise.all([
        supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle(),
        supabase.from("mlm_members").select("*").eq("user_id", user.id).maybeSingle(),
        supabase.from("user_kyc").select("status").eq("user_id", user.id).maybeSingle(),
        supabase.from("user_bank_details").select("status").eq("user_id", user.id).maybeSingle(),
      ]);
      setProfile(p);
      setMember(m);
      if (k) setKycStatus(k.status);
      if (b) setBankStatus(b.status);
      if (m?.sponsor_id) {
        const { data: sp } = await supabase.from("mlm_members").select("member_code").eq("id", m.sponsor_id).maybeSingle();
        setSponsorCode(sp?.member_code || "");
      }
      const { data: rb } = await supabase
        .from("direct_wallet_transactions")
        .select("amount,direction,event_type")
        .eq("user_id", user.id)
        .eq("direction", "credit");
      const list = (rb || []).filter((r: any) => /referral|direct/i.test(r.event_type || ""));
      setReferralBonus({ total: list.reduce((s: number, r: any) => s + Number(r.amount), 0), count: list.length });
    })();
  }, [user]);

  const memberStatus = member?.registration_status === "pending" ? "pending"
    : member?.status === "active" ? "active"
    : member?.registration_status || "pending";

  const quickLinks = [
    { label: "My Profile", desc: "Edit info & change password", icon: User, href: "/dashboard/profile" },
    { label: "KYC Verification", desc: "Upload ID documents", icon: ShieldCheck, href: "/dashboard/kyc", badge: kycStatus },
    { label: "Bank Details", desc: "Add bank for withdrawals", icon: Landmark, href: "/dashboard/bank", badge: bankStatus },
    { label: "ID Card", desc: "Download your ID card", icon: IdCard, href: "/dashboard/id-card" },
    { label: "Shop Products", desc: "Browse and buy", icon: Package, href: "/dashboard/shop" },
    { label: "My Orders", desc: "Track your orders", icon: ShoppingBag, href: "/dashboard/orders" },
    { label: "My Network", desc: "View your team", icon: Users, href: "/dashboard/referrals" },
    { label: "Weekly Team Report", desc: "Left/right joinings + export", icon: TrendingUp, href: "/dashboard/weekly-team-report" },
    { label: "Weekly Reports", desc: "Income & sales statements", icon: Crown, href: "/dashboard/reports" },
    { label: "Wallet", desc: "Earnings & withdrawals", icon: Wallet, href: "/dashboard/wallet" },
    { label: "Welcome Letter", desc: "", icon: FileText, href: "/dashboard/documents" },
    { label: "GST Bills", desc: "", icon: Receipt, href: "/dashboard/bills" },
    { label: "Support", desc: "Get help", icon: HeadphonesIcon, href: "/dashboard/support" },
  ];

  const showKycAlert = kycStatus !== "approved";
  const showBankAlert = bankStatus !== "approved";

  return (
    <UserDashboardLayout>
      <div className="member-home max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-6">
        <header className="flex items-end justify-between flex-wrap gap-5 pb-2">
          <div className="min-w-0">
            <p className="text-xs text-accent mb-3">NEWLIFE GLOBAL · MEMBER PORTAL</p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight break-words">
              Welcome back,<br className="sm:hidden" /> <span className="text-primary">{profile?.full_name || user?.user_metadata?.full_name || "Member"}.</span>
            </h1>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs text-accent mb-2">Account Status</p>
            <StatusBadge status={memberStatus} />
          </div>
        </header>

        <div className="grid lg:grid-cols-12 gap-5">
          <section className="member-identity lg:col-span-8 min-w-0 py-6">
            <dl className="grid sm:grid-cols-3 gap-5 mb-6">
              {[{ label: "Member ID", value: member?.member_code || "Pending" },
                { label: "Sponsor ID", value: sponsorCode || "—" },
                { label: "Package", value: member?.join_package || "—" }].map(item => (
                <div key={item.label} className="min-w-0">
                  <dt className="text-xs text-accent mb-2">{item.label}</dt>
                  <dd className="font-display text-lg font-bold break-words">{item.value}</dd>
                </div>
              ))}
            </dl>
            <AffiliateLinkCard />
          </section>
          <aside className="member-action lg:col-span-4 p-6 rounded-lg flex flex-col justify-between gap-6">
            <div>
              <AlertCircle className="w-8 h-8 mb-5" />
              <h2 className="font-display text-2xl font-bold">{showKycAlert || showBankAlert ? "Action Required" : "Account Verified"}</h2>
              <div className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between gap-3"><span>KYC</span><span className="capitalize">{kycStatus.replaceAll("_", " ")}</span></div>
                <div className="flex justify-between gap-3"><span>Bank Details</span><span className="capitalize">{bankStatus.replaceAll("_", " ")}</span></div>
              </div>
            </div>
            <div className="flex flex-wrap gap-4 text-sm font-semibold">
              {showKycAlert && <Link to="/dashboard/kyc" className="underline underline-offset-4">Complete KYC →</Link>}
              {showBankAlert && <Link to="/dashboard/bank" className="underline underline-offset-4">Bank Details →</Link>}
              {!showKycAlert && !showBankAlert && <Link to="/dashboard/documents" className="underline underline-offset-4">My Documents →</Link>}
            </div>
          </aside>
        </div>

        <div className="grid sm:grid-cols-3 gap-5">
          {[{ label: "Referral Bonus", value: "₹" + referralBonus.total.toLocaleString("en-IN"), icon: TrendingUp },
            { label: "Referrals Rewarded", value: referralBonus.count, icon: Users },
            { label: "Qualification", value: "30 PV Package", icon: ShieldCheck }].map((item, i) => (
            <Card key={item.label} className="rounded-lg border-border">
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-5">
                  <item.icon className={i === 1 ? "h-5 w-5 text-accent" : "h-5 w-5 text-primary"} />
                  <p className="text-xs text-muted-foreground">{item.label}</p>
                </div>
                <p className="font-display text-3xl font-bold break-words">{item.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <RepurchaseWalletCard />
        <PvSummaryCard />

        <WeeklyPositionCard />

        <StarBonusCard />

        {/* Quick Links */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {quickLinks.map((item) => (
            <Button asChild variant="ghost" key={item.label} className="h-auto p-0 whitespace-normal hover:bg-transparent"><Link to={item.href}>
              <Card className="member-shortcut bg-card rounded-lg cursor-pointer h-full w-full text-left">
                <CardContent className="p-5 flex flex-col items-start gap-4 min-h-36">
                  <div className="w-11 h-11 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <item.icon className="w-5 h-5 text-primary" />
                  </div>
                  <div className="flex-1">
                    <p className="font-display font-bold text-foreground text-sm">{item.label}</p>
                    <ArrowUpRight className="w-4 h-4 text-accent mt-2" />
                    {item.badge && (
                      <div className="mt-2"><StatusBadge status={item.badge} /></div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </Link></Button>
          ))}
        </div>
      </div>
    </UserDashboardLayout>
  );
};

export default UserDashboard;
