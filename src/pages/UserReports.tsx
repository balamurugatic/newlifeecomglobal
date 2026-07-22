import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { generateRoyalPDF, generateExcel, getWeekRange, getMonthRange, fmtINR, RoyalReportInput } from "@/lib/royalReport";
import { FileDown, FileSpreadsheet, Crown, CalendarDays } from "lucide-react";

const fmtDate = (d: Date) => d.toISOString().slice(0, 10);

const UserReports = () => {
  const { user } = useAuth();
  const def = getWeekRange(0);
  const [from, setFrom] = useState(fmtDate(def.start));
  const [to, setTo] = useState(fmtDate(def.end));
  const [profile, setProfile] = useState<{ full_name: string; email?: string; member_code?: string; mobile?: string; address?: string; photo_url?: string } | null>(null);
  const [settings, setSettings] = useState<{ weekly_enabled: boolean; monthly_enabled: boolean; show_member_photo: boolean; footer_note: string; watermark_text: string } | null>(null);
  const [income, setIncome] = useState<any[]>([]);
  const [pairLogs, setPairLogs] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const fromIso = new Date(from).toISOString();
    const toIso = new Date(to + "T23:59:59").toISOString();
    const [{ data: p }, { data: m }, { data: s }, { data: inc }, { data: plogs }, { data: ord }] = await Promise.all([
      supabase.from("profiles").select("full_name,mobile,address,photo_url").eq("user_id", user.id).maybeSingle(),
      supabase.from("mlm_members").select("member_code").eq("user_id", user.id).maybeSingle(),
      supabase.from("statement_settings").select("*").limit(1).maybeSingle(),
      supabase.from("mlm_income").select("*").eq("user_id", user.id).gte("created_at", fromIso).lte("created_at", toIso).order("created_at", { ascending: false }),
      supabase.from("mlm_matching_income_logs").select("*").eq("user_id", user.id).gte("created_at", fromIso).lte("created_at", toIso).order("created_at", { ascending: false }),
      supabase.from("orders").select("id,order_number,total,subtotal,created_at,payment_status,order_status,is_repurchase").eq("user_id", user.id).eq("payment_status", "paid").gte("created_at", fromIso).lte("created_at", toIso).order("created_at", { ascending: false }),
    ]);
    setProfile({ full_name: p?.full_name || "Member", email: user.email, member_code: m?.member_code, mobile: (p as any)?.mobile, address: (p as any)?.address, photo_url: (p as any)?.photo_url });
    setSettings(s as any);
    setIncome(inc || []);
    setPairLogs(plogs || []);
    setOrders(ord || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [user, from, to]);

  // Realtime auto-refresh: refetch when income / pair-matching / orders change for this user
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`user-reports-${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "mlm_income", filter: `user_id=eq.${user.id}` }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "mlm_matching_income_logs", filter: `user_id=eq.${user.id}` }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `user_id=eq.${user.id}` }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, from, to]);

  const isPairMatching = (t: string) => /match|pair/i.test(t || "");

  const totals = useMemo(() => {
    const pairNet = pairLogs.reduce((s, l) => s + Number(l.net_amount || 0), 0);
    const pairGross = pairLogs.reduce((s, l) => s + Number(l.gross_amount || 0), 0);
    const pairAdmin = pairLogs.reduce((s, l) => s + Number(l.admin_charge || 0), 0);
    const pairTds = pairLogs.reduce((s, l) => s + Number(l.tds_amount || 0), 0);
    const pairRep = pairLogs.reduce((s, l) => s + Number(l.repurchase_amount || 0), 0);
    const teamIncome = income.filter(i => !isPairMatching(i.type)).reduce((s, i) => s + Number(i.amount), 0);
    const salesAmt = orders.reduce((s, o) => s + Number(o.total || 0), 0);
    const salesSub = orders.reduce((s, o) => s + Number(o.subtotal || 0), 0);
    return { pairNet, pairGross, pairAdmin, pairTds, pairRep, teamIncome, total: pairNet + teamIncome, salesAmt, salesSub, salesCount: orders.length };
  }, [income, pairLogs, orders]);

  const hasAnyActivity = income.length > 0 || pairLogs.length > 0 || orders.length > 0;


  const fmtPeriod = (d: string) => { const x = new Date(d); return `${String(x.getDate()).padStart(2,'0')}/${String(x.getMonth()+1).padStart(2,'0')}/${x.getFullYear()}`; };
  const periodLabel = `${fmtPeriod(from)} to ${fmtPeriod(to)}`;

  const memberDetails = {
    name: profile?.full_name || "Member",
    id: profile?.member_code,
    email: profile?.email,
    mobile: profile?.mobile,
    address: profile?.address,
    photoUrl: settings?.show_member_photo !== false ? profile?.photo_url : undefined,
  };

  const [mode, setMode] = useState<"weekly" | "monthly">("weekly");
  const titleFor = (base: string) => (mode === "monthly" ? base.replace("Weekly", "Monthly") : base);

  const buildIncomeReport = (): RoyalReportInput => ({
    title: titleFor("Weekly Income Report"),
    subtitle: `Period: ${periodLabel}`,
    user: memberDetails,
    watermarkText: settings?.watermark_text,
    footerNote: settings?.footer_note,
    summary: [
      { label: "Pair Matching (Gross)", value: fmtINR(totals.pairGross) },
      { label: "Admin Charge", value: `− ${fmtINR(totals.pairAdmin)}` },
      { label: "TDS", value: `− ${fmtINR(totals.pairTds)}` },
      { label: "Repurchase Deduction", value: `− ${fmtINR(totals.pairRep)}` },
      { label: "Pair Matching (Net)", value: fmtINR(totals.pairNet) },
      { label: "Team Development", value: fmtINR(totals.teamIncome) },
      { label: "Total Earned (Net)", value: fmtINR(totals.total) },
    ],
    sections: [
      {
        title: "Pair Matching Statement (Week / PV / Deductions)",
        head: ["Date", "Week", "PV", "Pairs", "Gross", "Admin 5%", "TDS 2%", "Repurchase 3%", "Net"],
        rows: pairLogs.map(l => [
          new Date(l.created_at).toLocaleDateString(),
          l.week_tag || "-",
          String(l.matching_pv || 0),
          String(l.pairs_matched || 0),
          fmtINR(Number(l.gross_amount || 0)),
          fmtINR(Number(l.admin_charge || 0)),
          fmtINR(Number(l.tds_amount || 0)),
          fmtINR(Number(l.repurchase_amount || 0)),
          fmtINR(Number(l.net_amount || 0)),
        ]),
      },
      {
        title: "Pair Matching Income",
        head: ["Date", "Type", "Description", "Status", "Amount"],
        rows: income.filter(i => isPairMatching(i.type)).map(i => [
          new Date(i.created_at).toLocaleDateString(), i.type, i.description || "-", i.status, fmtINR(Number(i.amount)),
        ]),
      },
      {
        title: "Team Development Income",
        head: ["Date", "Type", "Description", "Status", "Amount"],
        rows: income.filter(i => !isPairMatching(i.type)).map(i => [
          new Date(i.created_at).toLocaleDateString(), i.type, i.description || "-", i.status, fmtINR(Number(i.amount)),
        ]),
      },
    ],
    fileBaseName: `NewLife-${mode === "monthly" ? "Monthly" : "Weekly"}-Income-${from}_${to}`,
  });

  const buildSalesReport = (): RoyalReportInput => {
    return {
      title: titleFor("Weekly Sales Report"),
      subtitle: `${from} → ${to}`,
      user: memberDetails,
      watermarkText: settings?.watermark_text,
      footerNote: settings?.footer_note,
      summary: [
        { label: "Total Sales", value: fmtINR(totals.salesAmt) },
        { label: "Orders", value: String(totals.salesCount) },
        { label: "Avg Order", value: fmtINR(totals.salesCount ? totals.salesAmt / totals.salesCount : 0) },
        { label: "Business Volume (Subtotal)", value: fmtINR(totals.salesSub) },
      ],
      sections: [
        {
          title: "Order Details",
          head: ["Order #", "Date", "Type", "Subtotal", "Total", "Status"],
          rows: orders.map(o => [
            o.order_number || o.id?.slice(0, 8),
            new Date(o.created_at).toLocaleDateString(),
            o.is_repurchase ? "Repurchase" : "Shop",
            fmtINR(Number(o.subtotal || 0)),
            fmtINR(Number(o.total || 0)),
            o.order_status || o.payment_status || "-",
          ]),
        },
      ],
      fileBaseName: `NewLife-${mode === "monthly" ? "Monthly" : "Weekly"}-Sales-${from}_${to}`,
    };
  };

  return (
    <UserDashboardLayout>
      <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        <h1 className="font-display text-2xl font-bold flex items-center gap-2">
          <Crown className="w-6 h-6 text-primary" /> Income Statements
        </h1>

        <Card>
          <CardContent className="pt-6 space-y-3">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant={mode === "weekly" ? "default" : "outline"} onClick={() => setMode("weekly")} disabled={settings?.weekly_enabled === false}>
                <CalendarDays className="w-4 h-4 mr-1" /> Weekly
              </Button>
              <Button size="sm" variant={mode === "monthly" ? "default" : "outline"} onClick={() => setMode("monthly")} disabled={settings?.monthly_enabled === false}>
                <CalendarDays className="w-4 h-4 mr-1" /> Monthly
              </Button>
            </div>
            <div className="flex flex-wrap gap-3 items-end">
              <div><Label>From</Label><Input type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
              <div><Label>To</Label><Input type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
              {mode === "weekly" ? (
                <>
                  <Button variant="outline" size="sm" onClick={() => { const w = getWeekRange(0); setFrom(fmtDate(w.start)); setTo(fmtDate(w.end)); }}>This Week</Button>
                  <Button variant="outline" size="sm" onClick={() => { const w = getWeekRange(-1); setFrom(fmtDate(w.start)); setTo(fmtDate(w.end)); }}>Last Week</Button>
                </>
              ) : (
                <>
                  <Button variant="outline" size="sm" onClick={() => { const w = getMonthRange(0); setFrom(fmtDate(w.start)); setTo(fmtDate(w.end)); }}>This Month</Button>
                  <Button variant="outline" size="sm" onClick={() => { const w = getMonthRange(-1); setFrom(fmtDate(w.start)); setTo(fmtDate(w.end)); }}>Last Month</Button>
                </>
              )}
              <div className="ml-auto text-xs text-muted-foreground">Period: <strong className="text-foreground">{periodLabel}</strong></div>
            </div>
          </CardContent>
        </Card>

        {/* Member Details */}
        <Card>
          <CardContent className="p-5 flex gap-4 items-start">
            {memberDetails.photoUrl && (
              <img src={memberDetails.photoUrl} alt={memberDetails.name} className="w-20 h-20 rounded-lg object-cover border border-border" />
            )}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm flex-1">
              <div><p className="text-xs text-muted-foreground">Member Name</p><p className="font-semibold">{memberDetails.name}</p></div>
              <div><p className="text-xs text-muted-foreground">Member ID</p><p className="font-semibold">{memberDetails.id || "—"}</p></div>
              <div><p className="text-xs text-muted-foreground">Mobile</p><p className="font-semibold">{memberDetails.mobile || "—"}</p></div>
              <div><p className="text-xs text-muted-foreground">Email</p><p className="font-semibold break-all">{memberDetails.email || "—"}</p></div>
              <div className="sm:col-span-2 lg:col-span-2"><p className="text-xs text-muted-foreground">Address</p><p className="font-semibold">{memberDetails.address || "—"}</p></div>
            </div>
          </CardContent>
        </Card>

        {!loading && !hasAnyActivity && (
          <Card className="border-dashed">
            <CardContent className="p-8 text-center space-y-1">
              <p className="text-sm font-semibold text-muted-foreground">No business activity found for the selected period.</p>
              <p className="text-xs text-muted-foreground">Try a different date range or wait for your next payout / order to be processed.</p>
            </CardContent>
          </Card>
        )}

        <div className="grid sm:grid-cols-2 gap-4">

          <Card>
            <CardContent className="p-5 space-y-3">
              <h2 className="font-display font-bold text-lg">{mode === "monthly" ? "Monthly" : "Weekly"} Income Statement</h2>
              <div className="text-sm space-y-1">
                <p>Pair Matching Gross: <strong>{fmtINR(totals.pairGross)}</strong></p>
                <p className="text-xs text-muted-foreground pl-3">− Admin 5%: {fmtINR(totals.pairAdmin)} · − TDS 2%: {fmtINR(totals.pairTds)} · − Repurchase 3%: {fmtINR(totals.pairRep)}</p>
                <p>Pair Matching Net: <strong>{fmtINR(totals.pairNet)}</strong></p>
                <p>Team Development Income: <strong>{fmtINR(totals.teamIncome)}</strong></p>
                <p>Total (Net): <strong className="text-primary">{fmtINR(totals.total)}</strong></p>
              </div>
              <div className="flex gap-2">
                <Button onClick={() => generateRoyalPDF(buildIncomeReport())} disabled={loading} className="btn-gold">
                  <FileDown className="w-4 h-4 mr-1" /> PDF
                </Button>
                <Button variant="outline" onClick={() => generateExcel(buildIncomeReport())} disabled={loading}>
                  <FileSpreadsheet className="w-4 h-4 mr-1" /> Excel
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 space-y-3">
              <h2 className="font-display font-bold text-lg">{mode === "monthly" ? "Monthly" : "Weekly"} Sales Statement</h2>
              <div className="text-sm space-y-1">
                <p>Total Sales: <strong>{fmtINR(totals.salesAmt)}</strong></p>
                <p>Orders: <strong>{totals.salesCount}</strong></p>
                <p>Avg Order: <strong>{fmtINR(totals.salesCount ? totals.salesAmt / totals.salesCount : 0)}</strong></p>
              </div>
              <div className="flex gap-2">
                <Button onClick={() => generateRoyalPDF(buildSalesReport())} disabled={loading} className="btn-gold">
                  <FileDown className="w-4 h-4 mr-1" /> PDF
                </Button>
                <Button variant="outline" onClick={() => generateExcel(buildSalesReport())} disabled={loading}>
                  <FileSpreadsheet className="w-4 h-4 mr-1" /> Excel
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <p className="text-xs text-muted-foreground text-center italic">
          Royal-themed PDF with company branding · "Your Growth Is Our Mission"
        </p>
      </div>
    </UserDashboardLayout>
  );
};

export default UserReports;
