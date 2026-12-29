import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { Button } from "@/components/ui/button";
import StatusBadge from "@/components/user/StatusBadge";
import PvSummaryCard from "@/components/user/PvSummaryCard";
import StarBonusCard from "@/components/user/StarBonusCard";
import WeeklyPositionCard from "@/components/user/WeeklyPositionCard";
import { useMemberDashboardMetrics } from "@/hooks/useMemberDashboardMetrics";
import { useWeeklyRank } from "@/hooks/useWeeklyRank";
import { packageLabel } from "@/lib/memberDashboard";

import { ShoppingBag, Users, Wallet, HeadphonesIcon, User, Package, ShieldCheck, Landmark, IdCard, AlertCircle, TrendingUp, Crown, FileText, Receipt, ArrowUpRight, BadgeCheck } from "lucide-react";

const UserDashboard = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [member, setMember] = useState<any>(null);
  const [sponsorCode, setSponsorCode] = useState<string>("");
  const [kycStatus, setKycStatus] = useState<string>("not_submitted");
  const [bankStatus, setBankStatus] = useState<string>("not_submitted");
  const [earnings, setEarnings] = useState({ total: 0, referral: 0, pair: 0, leader: 0, other: 0 });
  const metrics = useMemberDashboardMetrics(user?.id);
  const designation = useWeeklyRank(user?.id)?.held.rank || "";
  const [packageName, setPackageName] = useState("");
  const [legs, setLegs] = useState({ left: 0, right: 0 });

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
      // Existing read-only lookups: sponsor's Member ID, binary leg counts by placement, and the package name.
      const isId = /^[0-9a-f-]{36}$/i.test(m?.join_package || "");
      const [{ data: sp }, { data: tree }, { data: pk }, { data: pin }] = await Promise.all([
        m?.sponsor_id ? supabase.rpc("get_sponsor_tree_preview", { p_sponsor_member_id: m.sponsor_id }) : Promise.resolve({ data: null }),
        m?.id ? supabase.rpc("get_sponsor_tree_preview", { p_sponsor_member_id: m.id }) : Promise.resolve({ data: null }),
        isId ? supabase.from("packages").select("name").eq("id", m.join_package).maybeSingle() : Promise.resolve({ data: null }),
        supabase.from("epins").select("package_type").eq("used_by_user", user.id).eq("status", "used").order("used_at", { ascending: false }).limit(1).maybeSingle(),
      ]);
      setSponsorCode((sp as any)?.sponsor_member_code || "");
      setLegs({ left: Number((tree as any)?.left_count || 0), right: Number((tree as any)?.right_count || 0) });
      setPackageName(packageLabel(m?.join_package, (pk as any)?.name, (pin as any)?.package_type));
      const [{ data: w }, { data: inc }] = await Promise.all([
        supabase.from("wallets").select("total_earned").eq("user_id", user.id).maybeSingle(),
        supabase.from("mlm_income").select("type,amount").eq("user_id", user.id),
      ]);
      const sum = (f: (t: string) => boolean) => (inc || []).filter((r: any) => f(r.type || "")).reduce((s: number, r: any) => s + Number(r.amount || 0), 0);
      const referral = sum(t => /referral|direct/i.test(t));
      const pair = sum(t => /binary|pair|matching/i.test(t));
      const leader = sum(t => /leader|royal|rank|star/i.test(t));
      const allInc = sum(() => true);
      setEarnings({ total: Number(w?.total_earned ?? allInc), referral, pair, leader, other: Math.max(0, allInc - referral - pair - leader) });
    })();
  }, [user]);

  const memberStatus = member?.registration_status === "pending" ? "pending"
    : member?.status === "active" ? "active"
    : member?.registration_status || "pending";

  const quickLinks = [
    { label: "My Team", icon: Users, href: "/dashboard/network" },
    { label: "Earnings", icon: Wallet, href: "/dashboard/income" },
    { label: "My Profile", icon: User, href: "/dashboard/profile" },
    { label: "KYC Verification", icon: ShieldCheck, href: "/dashboard/kyc", badge: kycStatus },
    { label: "Bank Details", icon: Landmark, href: "/dashboard/bank", badge: bankStatus },
    { label: "ID Card", icon: IdCard, href: "/dashboard/id-card" },
    { label: "Shop Products", icon: Package, href: "/dashboard/shop" },
    { label: "My Orders", icon: ShoppingBag, href: "/dashboard/orders" },
    { label: "Weekly Reports", icon: Crown, href: "/dashboard/reports" },
    { label: "Welcome Letter", icon: FileText, href: "/dashboard/documents" },
    { label: "GST Bills", icon: Receipt, href: "/dashboard/bills" },
    { label: "Support", icon: HeadphonesIcon, href: "/dashboard/support" },
  ];

  const verified = kycStatus === "approved" && bankStatus === "approved";
  const name = profile?.full_name || user?.user_metadata?.full_name || "Member";
  const inr = (n: number) => "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const na = (v?: string) => v && v.trim() ? v : "Not Assigned";

  return (
    <UserDashboardLayout>
      <div className="member-home max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6">
        <div className="grid lg:grid-cols-12 gap-5">
          <section className="member-profile lg:col-span-8 rounded-xl overflow-hidden min-w-0">
            <div className="member-profile-head p-6 flex items-center gap-5 flex-wrap">
              <div className="h-20 w-20 rounded-full overflow-hidden border-4 border-primary-foreground/30 bg-primary-foreground/10 flex items-center justify-center flex-shrink-0">
                {profile?.photo_url ? <img src={profile.photo_url} alt={name} className="h-full w-full object-cover" /> : <User className="h-9 w-9" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold opacity-90">WELCOME BACK,</p>
                <h1 className="font-display text-2xl sm:text-[28px] font-extrabold uppercase break-words">{name}</h1>
                <p className="text-base font-bold mt-1">User ID: {member?.member_code || "Pending"}</p>
              </div>
              <StatusBadge status={memberStatus} />
            </div>
            <dl className="bg-card grid grid-cols-2 sm:grid-cols-4 gap-4 p-6">
              {[{ label: "Sponsor ID", value: na(sponsorCode) },
                { label: "Current Package", value: na(packageName) },
                { label: "Designation", value: na(designation) },
                { label: "Account Status", value: verified ? "VERIFIED" : "PENDING" }].map(i => (
                <div key={i.label} className="min-w-0">
                  <dt className="text-[13px] font-semibold text-muted-foreground mb-1">{i.label}</dt>
                  <dd className="font-display text-base font-bold text-foreground break-words">{i.value}</dd>
                </div>
              ))}
            </dl>
          </section>
          <aside className="member-verified lg:col-span-4 p-6 rounded-xl flex flex-col justify-between gap-5">
            <div>
              {verified ? <BadgeCheck className="w-10 h-10 text-success mb-4" /> : <AlertCircle className="w-10 h-10 mb-4" />}
              <h2 className="font-display text-2xl font-extrabold">{verified ? "ACCOUNT VERIFIED" : "ACTION REQUIRED"}</h2>
              <div className="mt-4 space-y-2 text-sm font-semibold">
                <div className="flex justify-between gap-3"><span>KYC</span><span className="uppercase">{kycStatus.replace(/_/g, " ")}</span></div>
                <div className="flex justify-between gap-3"><span>Bank Details</span><span className="uppercase">{bankStatus.replace(/_/g, " ")}</span></div>
              </div>
            </div>
            <div className="flex flex-wrap gap-4 text-sm font-bold">
              {kycStatus !== "approved" && <Link to="/dashboard/kyc" className="underline underline-offset-4">Complete KYC →</Link>}
              {bankStatus !== "approved" && <Link to="/dashboard/bank" className="underline underline-offset-4">Bank Details →</Link>}
              {verified && <span className="text-success">APPROVED</span>}
            </div>
          </aside>
        </div>

        <section className="member-earnings rounded-xl p-6 grid lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-5">
            <p className="text-sm font-bold opacity-90">TOTAL EARNINGS</p>
            <p className="font-display text-[34px] sm:text-4xl font-extrabold break-words">{inr(earnings.total)}</p>
          </div>
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[["Referral", earnings.referral], ["Pair / Binary", earnings.pair], ["Leadership", earnings.leader], ["Other", earnings.other]].map(([l, v]) => (
              <div key={l as string} className="rounded-lg bg-primary-foreground/10 p-3">
                <p className="text-[13px] font-semibold opacity-90">{l}</p>
                <p className="font-display text-lg font-bold">{inr(v as number)}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[{ label: "Total Direct Referrals", value: metrics.total_direct_referrals, icon: Users },
            { label: "Total Team Members", value: metrics.total_team_members, icon: Users },
            { label: "Total Left Members", value: legs.left, icon: Users },
            { label: "Total Right Members", value: legs.right, icon: Users },
            { label: "Total Active Members", value: metrics.total_active_members, icon: TrendingUp },
            { label: "Total Inactive Members", value: metrics.total_inactive_members, icon: Users },
            { label: "Matched Pairs", value: Number(member?.total_matched_pairs || 0), icon: Crown },
            { label: "Current Package", value: na(packageName), icon: Package }].map(item => (
            <Card key={item.label} className="member-stat rounded-xl">
              <CardContent className="p-5">
                <div className="flex items-center gap-2 mb-3">
                  <item.icon className="h-5 w-5 text-primary" />
                  <p className="text-[13px] font-semibold text-muted-foreground">{item.label}</p>
                </div>
                <p className="font-display text-2xl font-extrabold text-foreground break-words">{item.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <PvSummaryCard />
        <WeeklyPositionCard />
        <StarBonusCard />

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {quickLinks.map((item) => (
            <Button asChild variant="ghost" key={item.label} className="h-auto p-0 whitespace-normal hover:bg-transparent"><Link to={item.href}>
              <Card className="member-shortcut bg-card rounded-xl cursor-pointer h-full w-full text-left">
                <CardContent className="p-5 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <item.icon className="w-5 h-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-display font-bold text-foreground text-sm">{item.label}</p>
                    {item.badge && <div className="mt-1"><StatusBadge status={item.badge} /></div>}
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-primary" />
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
