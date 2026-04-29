import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { generateRoyalPDF, generateExcel, getWeekRange, fmtINR, RoyalReportInput } from "@/lib/royalReport";
import { FileDown, FileSpreadsheet, Crown } from "lucide-react";

const fmtDate = (d: Date) => d.toISOString().slice(0, 10);

const UserReports = () => {
  const { user } = useAuth();
  const def = getWeekRange(0);
  const [from, setFrom] = useState(fmtDate(def.start));
  const [to, setTo] = useState(fmtDate(def.end));
  const [profile, setProfile] = useState<{ full_name: string; email?: string; member_code?: string } | null>(null);
  const [income, setIncome] = useState<any[]>([]);
  const [direct, setDirect] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const fromIso = new Date(from).toISOString();
    const toIso = new Date(to + "T23:59:59").toISOString();
    const [{ data: p }, { data: m }, { data: inc }, { data: dir }, { data: ord }] = await Promise.all([
      supabase.from("profiles").select("full_name").eq("user_id", user.id).maybeSingle(),
      supabase.from("mlm_members").select("member_code").eq("user_id", user.id).maybeSingle(),
      supabase.from("mlm_income").select("*").eq("user_id", user.id).gte("created_at", fromIso).lte("created_at", toIso).order("created_at", { ascending: false }),
      supabase.from("direct_wallet_transactions").select("*").eq("user_id", user.id).gte("created_at", fromIso).lte("created_at", toIso).order("created_at", { ascending: false }),
      supabase.from("invoices").select("*, customers(name)").eq("created_by", user.id).gte("invoice_date", from).lte("invoice_date", to).order("invoice_date", { ascending: false }),
    ]);
    setProfile({ full_name: p?.full_name || "Member", email: user.email, member_code: m?.member_code });
    setIncome(inc || []);
    setDirect(dir || []);
    setOrders(ord || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [user, from, to]);

  const totals = useMemo(() => {
    const directIncome = direct.filter(d => d.direction === "credit").reduce((s, d) => s + Number(d.amount), 0);
    const teamIncome = income.reduce((s, i) => s + Number(i.amount), 0);
    const salesAmt = orders.reduce((s, o) => s + Number(o.total), 0);
    return { directIncome, teamIncome, total: directIncome + teamIncome, salesAmt, salesCount: orders.length };
  }, [income, direct, orders]);

  const buildIncomeReport = (): RoyalReportInput => ({
    title: "Weekly Income Report",
    subtitle: `${from} → ${to}`,
    user: { name: profile?.full_name || "Member", id: profile?.member_code, email: profile?.email },
    summary: [
      { label: "Direct Referral", value: fmtINR(totals.directIncome) },
      { label: "Team / MLM", value: fmtINR(totals.teamIncome) },
      { label: "Total Earned", value: fmtINR(totals.total) },
      { label: "Transactions", value: String(income.length + direct.length) },
    ],
    sections: [
      {
        title: "Direct Referral Income",
        head: ["Date", "Event", "Package", "Description", "Amount"],
        rows: direct.filter(d => d.direction === "credit").map(d => [
          new Date(d.created_at).toLocaleDateString(), d.event_type, d.package_type || "-", d.description || "-", fmtINR(Number(d.amount)),
        ]),
      },
      {
        title: "Team / MLM Income",
        head: ["Date", "Type", "Description", "Status", "Amount"],
        rows: income.map(i => [
          new Date(i.created_at).toLocaleDateString(), i.type, i.description || "-", i.status, fmtINR(Number(i.amount)),
        ]),
      },
    ],
    fileBaseName: `NewLife-Income-${from}_${to}`,
  });

  const buildSalesReport = (): RoyalReportInput => {
    const byProduct: Record<string, number> = {};
    orders.forEach(o => { const k = (o.customers as any)?.name || "Customer"; byProduct[k] = (byProduct[k] || 0) + Number(o.total); });
    const top = Object.entries(byProduct).sort((a, b) => b[1] - a[1]).slice(0, 10);
    return {
      title: "Weekly Sales Report",
      subtitle: `${from} → ${to}`,
      user: { name: profile?.full_name || "Member", id: profile?.member_code, email: profile?.email },
      summary: [
        { label: "Total Sales", value: fmtINR(totals.salesAmt) },
        { label: "Orders", value: String(totals.salesCount) },
        { label: "Avg Order", value: fmtINR(totals.salesCount ? totals.salesAmt / totals.salesCount : 0) },
      ],
      sections: [
        {
          title: "Order Details",
          head: ["Invoice #", "Customer", "Date", "Subtotal", "GST", "Total"],
          rows: orders.map(o => [
            o.invoice_number, (o.customers as any)?.name || "-", o.invoice_date,
            fmtINR(Number(o.subtotal)),
            fmtINR(Number(o.cgst) + Number(o.sgst) + Number(o.igst)),
            fmtINR(Number(o.total)),
          ]),
        },
        {
          title: "Top Customers",
          head: ["Customer", "Total"],
          rows: top.map(([k, v]) => [k, fmtINR(v)]),
        },
      ],
      fileBaseName: `NewLife-Sales-${from}_${to}`,
    };
  };

  return (
    <UserDashboardLayout>
      <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        <h1 className="font-display text-2xl font-bold flex items-center gap-2">
          <Crown className="w-6 h-6 text-primary" /> Weekly Reports
        </h1>

        <Card>
          <CardContent className="pt-6 flex flex-wrap gap-3 items-end">
            <div><Label>From</Label><Input type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
            <div><Label>To</Label><Input type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
            <Button variant="outline" size="sm" onClick={() => { const w = getWeekRange(0); setFrom(fmtDate(w.start)); setTo(fmtDate(w.end)); }}>This Week</Button>
            <Button variant="outline" size="sm" onClick={() => { const w = getWeekRange(-1); setFrom(fmtDate(w.start)); setTo(fmtDate(w.end)); }}>Last Week</Button>
          </CardContent>
        </Card>

        <div className="grid sm:grid-cols-2 gap-4">
          <Card>
            <CardContent className="p-5 space-y-3">
              <h2 className="font-display font-bold text-lg">Income Report</h2>
              <div className="text-sm space-y-1">
                <p>Direct Referral: <strong>{fmtINR(totals.directIncome)}</strong></p>
                <p>Team / MLM: <strong>{fmtINR(totals.teamIncome)}</strong></p>
                <p>Total: <strong className="text-primary">{fmtINR(totals.total)}</strong></p>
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
              <h2 className="font-display font-bold text-lg">Sales Report</h2>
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
