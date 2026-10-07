import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import StatusBadge from "@/components/user/StatusBadge";
import AffiliateLinkCard from "@/components/user/AffiliateLinkCard";
import RepurchaseWalletCard from "@/components/user/RepurchaseWalletCard";
import PvSummaryCard from "@/components/user/PvSummaryCard";
import StarBonusCard from "@/components/user/StarBonusCard";
import WeeklyPositionCard from "@/components/user/WeeklyPositionCard";

import { ShoppingBag, Users, Wallet, HeadphonesIcon, User, Package, ShieldCheck, Landmark, IdCard, AlertCircle, TrendingUp, Crown } from "lucide-react";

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
    { label: "Support", desc: "Get help", icon: HeadphonesIcon, href: "/dashboard/support" },
  ];

  const showKycAlert = kycStatus !== "approved";
  const showBankAlert = bankStatus !== "approved";

  return (
    <UserDashboardLayout>
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        {/* Welcome */}
        <div className="bg-gradient-to-r from-primary to-primary/80 rounded-2xl p-6 md:p-8 text-primary-foreground">
          <h1 className="font-display text-2xl md:text-3xl font-bold mb-1">
            Welcome back, {profile?.full_name || "User"}! 👋
          </h1>
          <p className="text-primary-foreground/70 text-sm">
            Manage your account, complete KYC, and track your earnings.
          </p>
        </div>

        {/* Profile Summary */}
        <Card>
          <CardContent className="p-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Member ID</p>
              <p className="font-bold text-foreground mt-1">{member?.member_code || "Pending"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Sponsor ID</p>
              <p className="font-bold text-foreground mt-1">{sponsorCode || "—"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Package</p>
              <p className="font-bold text-foreground mt-1">{member?.join_package || "—"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Account Status</p>
              <div className="mt-1"><StatusBadge status={memberStatus} /></div>
            </div>
          </CardContent>
        </Card>

        <AffiliateLinkCard />

        {/* Referral Bonus Summary */}
        <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
          <CardContent className="p-5 grid sm:grid-cols-3 gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Referral Bonus</p>
                <p className="font-display font-bold text-foreground text-lg">₹{referralBonus.total.toLocaleString("en-IN")}</p>
              </div>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Referrals Rewarded</p>
              <p className="font-bold text-foreground mt-1">{referralBonus.count}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Qualification</p>
              <p className="font-bold text-foreground mt-1">30 PV Package</p>
            </div>
          </CardContent>
        </Card>

        <PvSummaryCard />

        <WeeklyPositionCard />

        <StarBonusCard />

        <RepurchaseWalletCard />

        {/* KYC/Bank alerts */}
        {(showKycAlert || showBankAlert) && (
          <Card className="border-yellow-500/30 bg-yellow-500/5">
            <CardContent className="p-4 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1 text-sm">
                <p className="font-semibold text-yellow-700 dark:text-yellow-400">Action Required</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Complete the following to unlock your ID card and withdrawals:
                </p>
                <div className="flex flex-wrap gap-2 mt-2">
                  {showKycAlert && (
                    <Link to="/dashboard/kyc" className="text-xs underline text-primary">Complete KYC →</Link>
                  )}
                  {showBankAlert && (
                    <Link to="/dashboard/bank" className="text-xs underline text-primary">Add Bank Details →</Link>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quick Links */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {quickLinks.map((item) => (
            <Link key={item.label} to={item.href}>
              <Card className="bg-card hover:shadow-md transition-all hover:-translate-y-0.5 cursor-pointer h-full">
                <CardContent className="p-5 flex items-start gap-3">
                  <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <item.icon className="w-5 h-5 text-primary" />
                  </div>
                  <div className="flex-1">
                    <p className="font-display font-bold text-foreground text-sm">{item.label}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
                    {item.badge && (
                      <div className="mt-2"><StatusBadge status={item.badge} /></div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </UserDashboardLayout>
  );
};

export default UserDashboard;
