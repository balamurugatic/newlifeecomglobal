import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Columns3, Download, Filter, Loader2, Search } from "lucide-react";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

type PackageRow = { id: string; name: string; amount: number };

type Row = {
  total: number; member_code: string | null; full_name: string | null; mobile: string | null;
  placement: string | null; referrer_code: string | null; referrer_name: string | null;
  package: string | null; pv: number | null; joined_at: string; status: string | null; kyc_status: string | null;
};

const split = (n?: string | null) => {
  const parts = (n || "").trim().split(/\s+/);
  return { first: parts[0] || "—", last: parts.slice(1).join(" ") || "—" };
};
const fmtDate = (d: string) => {
  const x = new Date(d);
  return `${String(x.getDate()).padStart(2, "0")}-${String(x.getMonth() + 1).padStart(2, "0")}-${x.getFullYear()}`;
};
const isoWeek = (d: Date) => {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - y.getTime()) / 86400000 + 1) / 7);
};

const COLS = [
  { key: "idx", label: "#" },
  { key: "code", label: "Distributor ID" },
  { key: "first", label: "First Name" },
  { key: "last", label: "Last Name" },
  { key: "placement", label: "Referrer Placement" },
  { key: "rcode", label: "Referrer ID" },
  { key: "rfirst", label: "Referrer First Name" },
  { key: "rlast", label: "Referrer Last Name" },
  { key: "package", label: "Package" },
  { key: "pv", label: "PV" },
  { key: "joined", label: "Joining Date" },
  { key: "status", label: "Status" },
] as const;
type ColKey = typeof COLS[number]["key"];

const sel = "h-9 rounded-md border border-input bg-background px-2 text-sm";

export default function UserDownlines() {
  const now = new Date();
  const [year, setYear] = useState<string>(String(now.getFullYear()));
  const [week, setWeek] = useState<string>("all");
  const [side, setSide] = useState<"left" | "right">("left");
  const [search, setSearch] = useState("");
  const [f, setF] = useState({ package: "", status: "", kyc: "", referrer: "", from: "", to: "" });
  const [visible, setVisible] = useState<Record<ColKey, boolean>>(
    Object.fromEntries(COLS.map((c) => [c.key, true])) as Record<ColKey, boolean>
  );
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<Row[]>([]);
  const [packages, setPackages] = useState<PackageRow[]>([]);

  useEffect(() => {
    let alive = true;
    supabase.from("mlm_packages").select("id, name, amount").then(({ data }) => {
      if (alive) setPackages((data as PackageRow[]) || []);
    });
    return () => { alive = false; };
  }, []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState(0);

  const params = useCallback((limit: number, offset: number) => ({
    p_side: side,
    p_year: year === "all" ? null : Number(year),
    p_week: week === "all" ? null : Number(week),
    p_search: search.trim() || null,
    p_package: f.package || null, p_status: f.status || null, p_kyc: f.kyc || null,
    p_referrer: f.referrer || null, p_from: f.from || null, p_to: f.to || null,
    p_limit: limit, p_offset: offset,
  }), [side, year, week, search, f]);

  const load = useCallback(async (pg: number) => {
    setLoading(true); setError(null);
    const { data, error } = await supabase.rpc("get_downlines" as any, params(pageSize, pg * pageSize) as any);
    setLoading(false);
    if (error) { setError(error.message); return; }
    setRows((data as Row[]) || []);
  }, [params, pageSize]);

  useEffect(() => { load(page); /* eslint-disable-next-line */ }, [page, pageSize, applied]);

  const onLoad = () => { setPage(0); setApplied((a) => a + 1); };
  const total = rows[0]?.total ?? 0;

  const toCells = (r: Row, i: number) => {
    const n = split(r.full_name), rn = split(r.referrer_name);
    return {
      idx: i + 1, code: r.member_code || "—", first: n.first, last: n.last,
      placement: r.placement === "right" ? "2 (Right)" : "1 (Left)",
      rcode: r.referrer_code || "—", rfirst: rn.first, rlast: rn.last,
      package: (() => {
        const pkg = packages.find((p) => String(p.amount) === String(r.package) || p.name === r.package);
        return pkg ? `${pkg.name} — ₹${Number(pkg.amount).toLocaleString("en-IN")}` : (r.package || "Not Purchased");
      })(), pv: r.pv ?? 0, joined: fmtDate(r.joined_at),
      status: r.status ? r.status[0].toUpperCase() + r.status.slice(1) : "—",
    } as Record<ColKey, string | number>;
  };

  const shownCols = COLS.filter((c) => visible[c.key]);

  const doExport = async (kind: "xlsx" | "csv" | "pdf") => {
    const { data, error } = await supabase.rpc("get_downlines" as any, { ...params(100, 0) } as any);
    if (error) return;
    // fetch all filtered pages (capped 100/page server-side)
    let all = (data as Row[]) || [];
    const t = all[0]?.total ?? 0;
    for (let off = 100; off < t; off += 100) {
      const r = await supabase.rpc("get_downlines" as any, params(100, off) as any);
      all = all.concat((r.data as Row[]) || []);
    }
    const body = all.map((r, i) => { const c = toCells(r, i); return shownCols.map((col) => c[col.key]); });
    const head = shownCols.map((c) => c.label);
    const name = `downlines_${side}_${year}_${week}`;
    if (kind === "pdf") {
      const doc = new jsPDF({ orientation: "landscape" });
      doc.text("NEWLIFE GLOBAL E-COMMERCE — Down Lines", 14, 12);
      autoTable(doc, { head: [head], body, startY: 18, styles: { fontSize: 7 } });
      doc.save(`${name}.pdf`);
    } else {
      const ws = XLSX.utils.aoa_to_sheet([head, ...body]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Down Lines");
      XLSX.writeFile(wb, `${name}.${kind}`, { bookType: kind });
    }
  };

  const years = useMemo(() => Array.from({ length: 5 }, (_, i) => String(now.getFullYear() - i)), []);

  return (
    <UserDashboardLayout>
      <div className="space-y-4">
        <div>
          <p className="text-xs text-muted-foreground">Home &gt; Down Lines</p>
          <h1 className="text-2xl font-semibold">Down Lines</h1>
          <p className="text-sm text-muted-foreground">View your downline members and placement details.</p>
        </div>

        <div className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-3">
          <label className="text-xs text-muted-foreground">Year<br />
            <select className={sel} value={year} onChange={(e) => setYear(e.target.value)}>
              <option value="all">All</option>
              {years.map((y) => <option key={y}>{y}</option>)}
            </select>
          </label>
          <label className="text-xs text-muted-foreground">Week<br />
            <select className={sel} value={week} onChange={(e) => setWeek(e.target.value)}>
              <option value="all">All</option>
              {Array.from({ length: 53 }, (_, i) => i + 1).map((w) => (
                <option key={w} value={w}>{w}{w === isoWeek(now) ? " (current)" : ""}</option>
              ))}
            </select>
          </label>
          <label className="text-xs text-muted-foreground">Placement<br />
            <select className={sel} value={side} onChange={(e) => setSide(e.target.value as any)}>
              <option value="left">1 (Left)</option>
              <option value="right">2 (Right)</option>
            </select>
          </label>
          <Button onClick={onLoad} disabled={loading} className="h-9">
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Load
          </Button>
        </div>

        <div className="rounded-lg border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b p-2">
            <div className="flex gap-2">
              <Popover>
                <PopoverTrigger asChild><Button variant="outline" size="sm"><Columns3 className="mr-1 h-4 w-4" />Columns</Button></PopoverTrigger>
                <PopoverContent className="w-56 space-y-2">
                  {COLS.map((c) => (
                    <label key={c.key} className="flex items-center gap-2 text-sm">
                      <Checkbox checked={visible[c.key]} onCheckedChange={(v) => setVisible((s) => ({ ...s, [c.key]: !!v }))} />
                      {c.label}
                    </label>
                  ))}
                </PopoverContent>
              </Popover>
              <Popover>
                <PopoverTrigger asChild><Button variant="outline" size="sm"><Filter className="mr-1 h-4 w-4" />Filters</Button></PopoverTrigger>
                <PopoverContent className="w-72 space-y-2">
                  <Input placeholder="Referrer ID" value={f.referrer} onChange={(e) => setF({ ...f, referrer: e.target.value })} />
                  <Input placeholder="Package (e.g. silver)" value={f.package} onChange={(e) => setF({ ...f, package: e.target.value })} />
                  <select className={sel + " w-full"} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
                    <option value="">Any status</option><option value="active">Active</option><option value="inactive">Inactive</option>
                  </select>
                  <select className={sel + " w-full"} value={f.kyc} onChange={(e) => setF({ ...f, kyc: e.target.value })}>
                    <option value="">Any KYC</option><option value="not_submitted">Not submitted</option>
                    <option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option>
                  </select>
                  <div className="flex gap-2">
                    <Input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
                    <Input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={onLoad}>Apply</Button>
                    <Button size="sm" variant="ghost" onClick={() => setF({ package: "", status: "", kyc: "", referrer: "", from: "", to: "" })}>Clear</Button>
                  </div>
                </PopoverContent>
              </Popover>
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button variant="outline" size="sm"><Download className="mr-1 h-4 w-4" />Export</Button></DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem onClick={() => doExport("xlsx")}>Export Excel</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => doExport("csv")}>Export CSV</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => doExport("pdf")}>Export PDF</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="h-9 pl-8" placeholder="Search Distributor ID / Name..." value={search}
                onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === "Enter" && onLoad()} />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr>{shownCols.map((c) => <th key={c.key} className="whitespace-nowrap px-3 py-2 text-left font-medium">{c.label}</th>)}</tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={shownCols.length} className="py-10 text-center text-muted-foreground"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></td></tr>
                ) : error ? (
                  <tr><td colSpan={shownCols.length} className="py-10 text-center">
                    <p className="font-medium">Unable to load downline data.</p>
                    <Button size="sm" variant="outline" className="mt-2" onClick={() => load(page)}>Retry</Button>
                  </td></tr>
                ) : rows.length === 0 ? (
                  <tr><td colSpan={shownCols.length} className="py-10 text-center">
                    <p className="font-medium">No Downline Members Found</p>
                    <p className="text-xs text-muted-foreground">Try changing the year, week, placement or search filters.</p>
                  </td></tr>
                ) : rows.map((r, i) => {
                  const c = toCells(r, page * pageSize + i);
                  return (
                    <tr key={`${r.member_code}-${i}`} className="border-t hover:bg-muted/30">
                      {shownCols.map((col) => (
                        <td key={col.key} className="whitespace-nowrap px-3 py-1.5">
                          {col.key === "status"
                            ? <Badge variant={r.status === "active" ? "default" : "secondary"}>{c.status}</Badge>
                            : c[col.key]}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t p-2 text-sm">
            <label className="flex items-center gap-2 text-muted-foreground">Rows per page:
              <select className={sel} value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }}>
                {[25, 50, 100].map((n) => <option key={n}>{n}</option>)}
              </select>
            </label>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">
                {total === 0 ? "0" : `${page * pageSize + 1}–${Math.min((page + 1) * pageSize, total)}`} of {total}
              </span>
              <Button size="sm" variant="outline" disabled={page === 0 || loading} onClick={() => setPage(page - 1)}>Previous</Button>
              <Button size="sm" variant="outline" disabled={(page + 1) * pageSize >= total || loading} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
          </div>
        </div>
      </div>
    </UserDashboardLayout>
  );
}
