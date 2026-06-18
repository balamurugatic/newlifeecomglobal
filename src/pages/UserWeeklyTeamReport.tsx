import { useEffect, useMemo, useState } from "react";
import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { exportToExcel, exportToPDF } from "@/lib/exportUtils";
import { Crown, FileDown, FileSpreadsheet, Users, TrendingUp, Calendar } from "lucide-react";

const fmtDate = (d: Date) => d.toISOString().slice(0, 10);

const getWeekRange = (offset = 0) => {
  const now = new Date();
  const day = now.getDay(); // 0 Sun .. 6 Sat
  const diffToMon = (day + 6) % 7;
  const start = new Date(now);
  start.setDate(now.getDate() - diffToMon + offset * 7);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 7);
  return { start, end };
};

type Row = {
  member_code: string | null;
  name: string | null;
  sponsor_code: string | null;
  joined_at: string;
  package_name: string | null;
  package_amount: number;
  pv: number;
  status: string;
};

type LegData = { members: Row[]; count: number; total_amount: number; total_pv: number };
type Report = { left: LegData; right: LegData; total_new_joinings: number };

const UserWeeklyTeamReport = () => {
  const { user } = useAuth();
  const w = getWeekRange(0);
  const [from, setFrom] = useState(fmtDate(w.start));
  const [to, setTo] = useState(fmtDate(new Date(w.end.getTime() - 86400000)));
  const [memberId, setMemberId] = useState<string | null>(null);
  const [memberCode, setMemberCode] = useState<string>("");
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase.from("mlm_members").select("id, member_code").eq("user_id", user.id).maybeSingle()
      .then(({ data }) => { setMemberId(data?.id || null); setMemberCode(data?.member_code || ""); });
  }, [user]);

  const load = async () => {
    if (!memberId) return;
    setLoading(true);
    const start = new Date(from + "T00:00:00").toISOString();
    const end = new Date(to + "T23:59:59.999").toISOString();
    const { data, error } = await supabase.rpc("get_weekly_team_joinings" as any, {
      p_member_id: memberId, p_start: start, p_end: end,
    });
    if (!error) setReport(data as unknown as Report);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [memberId, from, to]);

  const totals = useMemo(() => {
    if (!report) return { count: 0, pv: 0, amount: 0 };
    return {
      count: report.total_new_joinings,
      pv: (report.left.total_pv || 0) + (report.right.total_pv || 0),
      amount: (report.left.total_amount || 0) + (report.right.total_amount || 0),
    };
  }, [report]);

  const buildRows = (leg: "Left" | "Right", l: LegData) =>
    (l.members || []).map((m) => ({
      Leg: leg,
      "User ID": m.member_code || "—",
      "Member Name": m.name || "—",
      "Sponsor ID": m.sponsor_code || "—",
      "Joining Date": new Date(m.joined_at).toLocaleDateString(),
      "Package": m.package_name || "—",
      "Package Amount": m.package_amount,
      "PV": m.pv,
      "Status": m.status,
    }));

  const allRows = report ? [...buildRows("Left", report.left), ...buildRows("Right", report.right)] : [];

  const handleExcel = () => exportToExcel(allRows, `WeeklyTeamReport_${from}_${to}`, "Weekly Team");
  const handlePDF = () => {
    const cols = ["Leg", "User ID", "Member Name", "Sponsor ID", "Joining Date", "Package", "Amount", "PV", "Status"];
    const rows = allRows.map((r) => [r.Leg, r["User ID"], r["Member Name"], r["Sponsor ID"], r["Joining Date"], r.Package, `₹${r["Package Amount"]}`, r.PV, r.Status]);
    exportToPDF(`Weekly Team Joining Report — ${memberCode || "Member"} (${from} → ${to})`, cols, rows, `WeeklyTeamReport_${from}_${to}`);
  };

  const setQuickRange = (offset: number) => {
    const r = getWeekRange(offset);
    setFrom(fmtDate(r.start));
    setTo(fmtDate(new Date(r.end.getTime() - 86400000)));
  };

  const renderLeg = (title: string, leg: LegData, color: string) => (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Users className={`w-4 h-4 ${color}`} /> {title}
          </CardTitle>
          <Badge variant="secondary">{leg.count} joined</Badge>
        </div>
        <div className="text-xs text-muted-foreground flex gap-4 mt-1">
          <span>PV: <span className="font-bold text-foreground">{leg.total_pv}</span></span>
          <span>Amount: <span className="font-bold text-foreground">₹{Number(leg.total_amount).toLocaleString()}</span></span>
        </div>
      </CardHeader>
      <CardContent className="p-0 overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-muted/40">
            <tr>
              {["User ID", "Name", "Sponsor", "Date", "Package", "Amount", "PV", "Status"].map((h) => (
                <th key={h} className="text-left p-2">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {leg.members?.length ? leg.members.map((m, i) => (
              <tr key={i} className="border-t border-border">
                <td className="p-2 font-mono">{m.member_code || "—"}</td>
                <td className="p-2">{m.name || "—"}</td>
                <td className="p-2 font-mono">{m.sponsor_code || "—"}</td>
                <td className="p-2">{new Date(m.joined_at).toLocaleDateString()}</td>
                <td className="p-2">{m.package_name || "—"}</td>
                <td className="p-2">₹{Number(m.package_amount).toLocaleString()}</td>
                <td className="p-2">{m.pv}</td>
                <td className="p-2"><Badge variant={m.status === "active" ? "default" : "secondary"} className="text-[10px]">{m.status}</Badge></td>
              </tr>
            )) : (
              <tr><td colSpan={8} className="text-center py-6 text-muted-foreground">No joinings in this leg</td></tr>
            )}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );

  return (
    <UserDashboardLayout>
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-6 md:py-8 space-y-6">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold flex items-center gap-2">
            <Crown className="w-6 h-6 text-primary" /> Weekly Team Joining Report
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Member <span className="font-mono font-semibold">{memberCode || "—"}</span> · New joinings in your left & right legs.
          </p>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="pt-6 flex flex-wrap gap-3 items-end">
            <div><Label className="text-xs">Week Start</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
            <div><Label className="text-xs">Week End</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
            <Button size="sm" variant="outline" onClick={() => setQuickRange(0)}><Calendar className="w-3 h-3 mr-1" />This Week</Button>
            <Button size="sm" variant="outline" onClick={() => setQuickRange(-1)}>Last Week</Button>
            <Button size="sm" variant="outline" onClick={() => setQuickRange(-2)}>2 Weeks Ago</Button>
            <div className="ml-auto flex gap-2">
              <Button size="sm" onClick={handleExcel} disabled={!allRows.length} variant="outline">
                <FileSpreadsheet className="w-4 h-4 mr-1" /> Excel
              </Button>
              <Button size="sm" onClick={handlePDF} disabled={!allRows.length} className="btn-gold">
                <FileDown className="w-4 h-4 mr-1" /> PDF
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Summary */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Total New Joinings</p><p className="text-2xl font-bold mt-1 flex items-center gap-1"><TrendingUp className="w-5 h-5 text-primary" />{totals.count}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Left Leg</p><p className="text-2xl font-bold mt-1 text-emerald-600">{report?.left.count || 0}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Right Leg</p><p className="text-2xl font-bold mt-1 text-amber-600">{report?.right.count || 0}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Total PV</p><p className="text-2xl font-bold mt-1">{totals.pv}</p></CardContent></Card>
        </div>

        {loading && <p className="text-center py-8 text-muted-foreground">Loading…</p>}

        {!loading && report && (
          <div className="grid lg:grid-cols-2 gap-4">
            {renderLeg("Left Team", report.left, "text-emerald-600")}
            {renderLeg("Right Team", report.right, "text-amber-600")}
          </div>
        )}
      </div>
    </UserDashboardLayout>
  );
};

export default UserWeeklyTeamReport;
