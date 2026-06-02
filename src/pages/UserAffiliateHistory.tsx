import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { History, Search, Download, ExternalLink } from "lucide-react";

const PAGE = 50;

const UserAffiliateHistory = () => {
  const { user } = useAuth();
  const [rows, setRows] = useState<any[]>([]);
  const [orders, setOrders] = useState<Record<string, { order_number: string | null }>>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  const load = async (p = 0) => {
    if (!user) return;
    setLoading(true);
    const from = p * PAGE;
    const to = from + PAGE - 1;
    const { data } = await supabase
      .from("affiliate_wallet_transactions")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .range(from, to + 1);
    const list = data || [];
    setHasMore(list.length > PAGE);
    const trimmed = list.slice(0, PAGE);
    setRows(trimmed);

    const orderIds = Array.from(new Set(trimmed.map((r: any) => r.order_id).filter(Boolean)));
    if (orderIds.length) {
      const { data: ords } = await supabase
        .from("orders").select("id, order_number").in("id", orderIds);
      const map: Record<string, any> = {};
      (ords || []).forEach((o: any) => { map[o.id] = { order_number: o.order_number }; });
      setOrders(map);
    } else {
      setOrders({});
    }
    setLoading(false);
  };

  useEffect(() => { load(0); setPage(0); }, [user]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((r) => {
      const ord = r.order_id ? orders[r.order_id]?.order_number || "" : "";
      const prod = r.product_snapshot?.name || r.product_snapshot?.product_name || "";
      return (
        (r.description || "").toLowerCase().includes(term) ||
        String(ord).toLowerCase().includes(term) ||
        String(prod).toLowerCase().includes(term)
      );
    });
  }, [rows, orders, q]);

  const totalCredit = filtered.filter(r => r.direction === "credit").reduce((s, r) => s + Number(r.amount || 0), 0);
  const totalDebit = filtered.filter(r => r.direction !== "credit").reduce((s, r) => s + Number(r.amount || 0), 0);

  const exportCsv = () => {
    const header = ["Date", "Time", "Type", "Amount", "Order #", "Product", "Description"];
    const lines = filtered.map((r) => {
      const d = new Date(r.created_at);
      const ord = r.order_id ? orders[r.order_id]?.order_number || r.order_id : "";
      const prod = r.product_snapshot?.name || r.product_snapshot?.product_name || "";
      return [
        d.toLocaleDateString(),
        d.toLocaleTimeString(),
        r.direction,
        Number(r.amount || 0).toFixed(2),
        ord,
        prod,
        (r.description || "").replace(/[\r\n,]+/g, " "),
      ].map((x) => `"${String(x).replace(/"/g, '""')}"`).join(",");
    });
    const csv = [header.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `affiliate-history-${Date.now()}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <UserDashboardLayout>
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-6 md:py-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <History className="w-6 h-6 text-primary" /> Affiliate Wallet History
          </h1>
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={!filtered.length}>
            <Download className="w-4 h-4 mr-1" /> Export CSV
          </Button>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <Card><CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Showing</p>
            <p className="text-2xl font-bold">{filtered.length}</p>
            <p className="text-[11px] text-muted-foreground">transactions</p>
          </CardContent></Card>
          <Card><CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total Credited</p>
            <p className="text-2xl font-bold text-primary">+₹{totalCredit.toFixed(2)}</p>
          </CardContent></Card>
          <Card><CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total Debited</p>
            <p className="text-2xl font-bold">−₹{totalDebit.toFixed(2)}</p>
          </CardContent></Card>
        </div>

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by order #, product or description"
            className="pl-9"
          />
        </div>

        <Card>
          <CardContent className="p-0">
            {loading ? (
              <p className="text-center py-10 text-muted-foreground text-sm">Loading...</p>
            ) : filtered.length === 0 ? (
              <p className="text-center py-10 text-muted-foreground text-sm">
                No transactions found.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date / Time</TableHead>
                      <TableHead>Order #</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((t) => {
                      const d = new Date(t.created_at);
                      const ord = t.order_id ? orders[t.order_id]?.order_number : null;
                      const prod = t.product_snapshot?.name || t.product_snapshot?.product_name || "—";
                      return (
                        <TableRow key={t.id}>
                          <TableCell className="text-xs whitespace-nowrap">
                            {d.toLocaleDateString()}
                            <div className="text-[10px] text-muted-foreground">
                              {d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs">
                            {ord ? (
                              <Link to={`/dashboard/orders`} className="inline-flex items-center gap-1 text-primary hover:underline">
                                {ord} <ExternalLink className="w-3 h-3" />
                              </Link>
                            ) : t.order_id ? (
                              <span className="text-muted-foreground">{t.order_id.slice(0, 8)}</span>
                            ) : "—"}
                          </TableCell>
                          <TableCell className="text-xs max-w-[220px] truncate">{prod}</TableCell>
                          <TableCell className="text-xs max-w-[260px] truncate">{t.description || "—"}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className={t.direction === "credit"
                              ? "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/30"
                              : "bg-muted text-muted-foreground"}>
                              {t.direction === "credit" ? "Credit" : "Debit"}
                            </Badge>
                          </TableCell>
                          <TableCell className={`text-right font-bold ${t.direction === "credit" ? "text-primary" : "text-muted-foreground"}`}>
                            {t.direction === "credit" ? "+" : "−"}₹{Number(t.amount).toFixed(2)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex items-center justify-between">
          <Button variant="outline" size="sm" disabled={page === 0 || loading}
            onClick={() => { const p = page - 1; setPage(p); load(p); }}>
            Previous
          </Button>
          <span className="text-xs text-muted-foreground">Page {page + 1}</span>
          <Button variant="outline" size="sm" disabled={!hasMore || loading}
            onClick={() => { const p = page + 1; setPage(p); load(p); }}>
            Next
          </Button>
        </div>
      </div>
    </UserDashboardLayout>
  );
};

export default UserAffiliateHistory;
