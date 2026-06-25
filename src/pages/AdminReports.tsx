import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { generateRoyalPDF, generateExcel, getWeekRange, fmtINR, RoyalReportInput } from "@/lib/royalReport";
import { Crown, FileDown, FileSpreadsheet } from "lucide-react";

const fmtDate = (d: Date) => d.toISOString().slice(0, 10);

const AdminReports = () => {
  const def = getWeekRange(0);
  const [from, setFrom] = useState(fmtDate(def.start));
  const [to, setTo] = useState(fmtDate(def.end));
  const [users, setUsers] = useState<any[]>([]);
  const [userId, setUserId] = useState<string>("all");
  const [data, setData] = useState<{ income: any[]; direct: any[]; orders: any[] }>({ income: [], direct: [], orders: [] });

  useEffect(() => {
    supabase.from("profiles").select("user_id,full_name").order("full_name").then(({ data }) => setUsers(data || []));
  }, []);

  const load = async () => {
    const fromIso = new Date(from).toISOString();
    const toIso = new Date(to + "T23:59:59").toISOString();
    let inc = supabase.from("mlm_income").select("*,profiles!inner(full_name)" as any).gte("created_at", fromIso).lte("created_at", toIso);
    let dir = supabase.from("direct_wallet_transactions").select("*").gte("created_at", fromIso).lte("created_at", toIso);
    let ord = supabase.from("invoices").select("*, customers(name)").gte("invoice_date", from).lte("invoice_date", to);
    if (userId !== "all") {
      inc = inc.eq("user_id", userId); dir = dir.eq("user_id", userId); ord = ord.eq("created_by", userId);
    }
    const [{ data: i }, { data: d }, { data: o }] = await Promise.all([inc, dir, ord]);
    setData({ income: i || [], direct: d || [], orders: o || [] });
  };

  useEffect(() => { load(); }, [from, to, userId]);

  const totals = useMemo(() => {
    const directIncome = data.direct.filter(d => d.direction === "credit").reduce((s, d) => s + Number(d.amount), 0);
    const teamIncome = data.income.reduce((s, i) => s + Number(i.amount), 0);
    const salesAmt = data.orders.reduce((s, o) => s + Number(o.total), 0);
    return { directIncome, teamIncome, salesAmt, salesCount: data.orders.length };
  }, [data]);

  const userLabel = userId === "all" ? "All Users" : (users.find(u => u.user_id === userId)?.full_name || "User");

  const incomeReport = (): RoyalReportInput => ({
    title: "Weekly Income Report (Admin)",
    subtitle: `${from} → ${to} · ${userLabel}`,
    user: { name: userLabel, id: userId === "all" ? "GLOBAL" : userId.slice(0, 8) },
    summary: [
      { label: "Direct Referral", value: fmtINR(totals.directIncome) },
      { label: "Team Development", value: fmtINR(totals.teamIncome) },
      { label: "Total", value: fmtINR(totals.directIncome + totals.teamIncome) },
    ],
    sections: [
      { title: "Direct Referral", head: ["Date", "User ID", "Event", "Pkg", "Amount"],
        rows: data.direct.filter(d => d.direction === "credit").map(d => [
          new Date(d.created_at).toLocaleDateString(), d.user_id.slice(0, 8), d.event_type, d.package_type || "-", fmtINR(Number(d.amount))]) },
      { title: "Team Development Income", head: ["Date", "User ID", "Type", "Description", "Amount"],
        rows: data.income.map(i => [new Date(i.created_at).toLocaleDateString(), i.user_id.slice(0, 8), i.type, i.description || "-", fmtINR(Number(i.amount))]) },
    ],
    fileBaseName: `NewLife-Admin-Income-${from}_${to}`,
  });

  const salesReport = (): RoyalReportInput => ({
    title: "Weekly Sales Report (Admin)",
    subtitle: `${from} → ${to} · ${userLabel}`,
    user: { name: userLabel, id: userId === "all" ? "GLOBAL" : userId.slice(0, 8) },
    summary: [
      { label: "Total Sales", value: fmtINR(totals.salesAmt) },
      { label: "Orders", value: String(totals.salesCount) },
      { label: "Avg Order", value: fmtINR(totals.salesCount ? totals.salesAmt / totals.salesCount : 0) },
    ],
    sections: [
      { title: "Order Details", head: ["Invoice #", "Customer", "Date", "Subtotal", "GST", "Total"],
        rows: data.orders.map(o => [o.invoice_number, (o.customers as any)?.name || "-", o.invoice_date,
          fmtINR(Number(o.subtotal)), fmtINR(Number(o.cgst) + Number(o.sgst) + Number(o.igst)), fmtINR(Number(o.total))]) },
    ],
    fileBaseName: `NewLife-Admin-Sales-${from}_${to}`,
  });

  return (
    <AdminLayout>
      <div className="max-w-6xl mx-auto p-6 space-y-6">
        <h1 className="font-display text-2xl font-bold flex items-center gap-2">
          <Crown className="w-6 h-6 text-primary" /> Reports Center
        </h1>

        <Card>
          <CardContent className="pt-6 flex flex-wrap gap-3 items-end">
            <div><Label>From</Label><Input type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
            <div><Label>To</Label><Input type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
            <div className="min-w-[240px]">
              <Label>User</Label>
              <Select value={userId} onValueChange={setUserId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Users (Global)</SelectItem>
                  {users.map(u => <SelectItem key={u.user_id} value={u.user_id}>{u.full_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button variant="outline" size="sm" onClick={() => { const w = getWeekRange(0); setFrom(fmtDate(w.start)); setTo(fmtDate(w.end)); }}>This Week</Button>
            <Button variant="outline" size="sm" onClick={() => { const w = getWeekRange(-1); setFrom(fmtDate(w.start)); setTo(fmtDate(w.end)); }}>Last Week</Button>
          </CardContent>
        </Card>

        <div className="grid sm:grid-cols-2 gap-4">
          <Card>
            <CardHeader><CardTitle>Income Report</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm">Direct: <strong>{fmtINR(totals.directIncome)}</strong> · Team: <strong>{fmtINR(totals.teamIncome)}</strong></p>
              <div className="flex gap-2">
                <Button onClick={() => generateRoyalPDF(incomeReport())} className="btn-gold"><FileDown className="w-4 h-4 mr-1" /> PDF</Button>
                <Button variant="outline" onClick={() => generateExcel(incomeReport())}><FileSpreadsheet className="w-4 h-4 mr-1" /> Excel</Button>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Sales Report</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm">Sales: <strong>{fmtINR(totals.salesAmt)}</strong> · Orders: <strong>{totals.salesCount}</strong></p>
              <div className="flex gap-2">
                <Button onClick={() => generateRoyalPDF(salesReport())} className="btn-gold"><FileDown className="w-4 h-4 mr-1" /> PDF</Button>
                <Button variant="outline" onClick={() => generateExcel(salesReport())}><FileSpreadsheet className="w-4 h-4 mr-1" /> Excel</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminLayout>
  );
};

export default AdminReports;
