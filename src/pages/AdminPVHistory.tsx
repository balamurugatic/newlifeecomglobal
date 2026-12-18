import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Activity, Search, Package, TrendingUp, RefreshCw } from "lucide-react";
import { toast } from "sonner";

type Member = { user_id: string; member_code: string | null; full_name?: string | null };
type Order = {
  id: string; order_number: string; total: number; total_pv: number;
  pv_credited: boolean; payment_status: string; created_at: string;
};
type Income = {
  id: string; type: string; amount: number; description: string | null;
  status: string; from_user_id: string | null; from_order_id: string | null; created_at: string;
};

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
const inr = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

const AdminPVHistory = () => {
  const [members, setMembers] = useState<Member[]>([]);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: m } = await supabase
        .from("mlm_members")
        .select("user_id, member_code")
        .order("created_at", { ascending: false })
        .limit(1000);
      const ids = (m || []).map(x => x.user_id);
      const { data: profs } = await supabase
        .from("profiles")
        .select("user_id, full_name")
        .in("user_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
      const map = new Map((profs || []).map(p => [p.user_id, p.full_name]));
      setMembers((m || []).map(x => ({ ...x, full_name: map.get(x.user_id) || null })));
    })();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members.slice(0, 50);
    return members
      .filter(m =>
        (m.member_code || "").toLowerCase().includes(q) ||
        (m.full_name || "").toLowerCase().includes(q) ||
        m.user_id.toLowerCase().includes(q),
      )
      .slice(0, 50);
  }, [members, search]);

  const loadUser = async (userId: string) => {
    setSelectedId(userId);
    setLoading(true);
    const [{ data: o }, { data: inc }] = await Promise.all([
      supabase
        .from("orders")
        .select("id, order_number, total, total_pv, pv_credited, payment_status, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("mlm_income")
        .select("id, type, amount, description, status, from_user_id, from_order_id, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
    ]);
    setOrders((o as Order[]) || []);
    setIncomes((inc as Income[]) || []);
    setLoading(false);
  };

  const recreditOrder = async (orderId: string) => {
    const { error } = await supabase.rpc("admin_recredit_order_pv" as any, { p_order_id: orderId });
    if (error) toast.error(error.message);
    else { toast.success("Re-credit triggered"); if (selectedId) loadUser(selectedId); }
  };

  const totalSelfPV = orders.filter(o => o.pv_credited).reduce((s, o) => s + Number(o.total_pv || 0), 0);
  const matching = incomes.filter(i => i.type === "binary_matching").reduce((s, i) => s + Number(i.amount), 0);
  const totalCredits = incomes.reduce((s, i) => s + Number(i.amount), 0);
  const selected = members.find(m => m.user_id === selectedId);

  return (
    <AdminLayout>
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
            <Activity className="w-6 h-6" /> PV / BV History (Admin)
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Inspect any distributor's PV credits, BV flow, and matching results. Re-trigger order PV crediting when needed.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Select Distributor</CardTitle>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input placeholder="Name, code or user id" className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
              </div>
            </CardHeader>
            <CardContent className="p-0 max-h-[600px] overflow-y-auto">
              {filtered.length === 0 ? (
                <p className="p-4 text-sm text-muted-foreground">No matches.</p>
              ) : filtered.map(m => (
                <button
                  key={m.user_id}
                  onClick={() => loadUser(m.user_id)}
                  className={`w-full text-left px-4 py-2.5 border-b border-border hover:bg-muted/50 transition ${
                    selectedId === m.user_id ? "bg-primary/10" : ""
                  }`}
                >
                  <p className="text-sm font-medium truncate">{m.full_name || "—"}</p>
                  <p className="text-xs text-muted-foreground font-mono">{m.member_code || m.user_id.slice(0, 8)}</p>
                </button>
              ))}
            </CardContent>
          </Card>

          <div className="space-y-4">
            {!selectedId ? (
              <Card><CardContent className="p-10 text-center text-muted-foreground">
                Select a distributor to view their PV/BV history.
              </CardContent></Card>
            ) : (
              <>
                <Card>
                  <CardContent className="p-5 flex items-center justify-between gap-4 flex-wrap">
                    <div>
                      <p className="text-sm text-muted-foreground">Viewing</p>
                      <p className="font-semibold">{selected?.full_name || "—"}</p>
                      <p className="text-xs font-mono text-muted-foreground">{selected?.member_code || selectedId}</p>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => loadUser(selectedId)} disabled={loading}>
                      <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} /> Refresh
                    </Button>
                  </CardContent>
                </Card>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Card><CardContent className="p-5">
                    <div className="flex items-center gap-2 text-muted-foreground text-sm"><Package className="w-4 h-4" /> PV From Orders</div>
                    <p className="text-2xl font-bold mt-2">{totalSelfPV.toLocaleString("en-IN")} PV</p>
                  </CardContent></Card>
                  <Card><CardContent className="p-5">
                    <div className="flex items-center gap-2 text-muted-foreground text-sm"><TrendingUp className="w-4 h-4" /> Matching Income</div>
                    <p className="text-2xl font-bold mt-2 text-primary">{inr(matching)}</p>
                  </CardContent></Card>
                  <Card><CardContent className="p-5">
                    <div className="flex items-center gap-2 text-muted-foreground text-sm"><Activity className="w-4 h-4" /> Total Credits</div>
                    <p className="text-2xl font-bold mt-2">{inr(totalCredits)}</p>
                  </CardContent></Card>
                </div>

                <Tabs defaultValue="orders" className="space-y-4">
                  <TabsList>
                    <TabsTrigger value="orders">Order PV</TabsTrigger>
                    <TabsTrigger value="matching">Matching</TabsTrigger>
                    <TabsTrigger value="all">All Credits</TabsTrigger>
                  </TabsList>

                  <TabsContent value="orders">
                    <Card><CardContent className="p-0">
                      {loading ? <p className="p-6 text-sm text-muted-foreground">Loading…</p>
                      : orders.length === 0 ? <p className="p-6 text-sm text-muted-foreground">No orders.</p>
                      : <Table>
                        <TableHeader><TableRow>
                          <TableHead>Date</TableHead><TableHead>Order #</TableHead>
                          <TableHead>Amount</TableHead><TableHead>PV</TableHead>
                          <TableHead>Payment</TableHead><TableHead>BV</TableHead><TableHead></TableHead>
                        </TableRow></TableHeader>
                        <TableBody>{orders.map(o => (
                          <TableRow key={o.id}>
                            <TableCell className="text-sm">{fmtDate(o.created_at)}</TableCell>
                            <TableCell className="font-mono text-xs">{o.order_number}</TableCell>
                            <TableCell>{inr(o.total)}</TableCell>
                            <TableCell className="font-semibold">{Number(o.total_pv || 0).toLocaleString("en-IN")}</TableCell>
                            <TableCell><Badge variant={o.payment_status === "paid" ? "default" : "secondary"}>{o.payment_status}</Badge></TableCell>
                            <TableCell>{o.pv_credited
                              ? <Badge className="bg-green-600 hover:bg-green-600">Credited</Badge>
                              : <Badge variant="outline">Pending</Badge>}</TableCell>
                            <TableCell>
                              {o.payment_status === "paid" && (
                                <Button size="sm" variant="ghost" onClick={() => recreditOrder(o.id)}>
                                  Re-credit
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}</TableBody>
                      </Table>}
                    </CardContent></Card>
                  </TabsContent>

                  <TabsContent value="matching">
                    <Card><CardContent className="p-0">
                      {loading ? <p className="p-6 text-sm text-muted-foreground">Loading…</p>
                      : incomes.filter(i => i.type === "binary_matching").length === 0
                        ? <p className="p-6 text-sm text-muted-foreground">No matching income.</p>
                      : <Table>
                        <TableHeader><TableRow>
                          <TableHead>Date</TableHead><TableHead>Description</TableHead>
                          <TableHead>Amount</TableHead><TableHead>Status</TableHead>
                        </TableRow></TableHeader>
                        <TableBody>{incomes.filter(i => i.type === "binary_matching").map(i => (
                          <TableRow key={i.id}>
                            <TableCell className="text-sm">{fmtDate(i.created_at)}</TableCell>
                            <TableCell className="text-sm">{i.description || "Pair matching"}</TableCell>
                            <TableCell className="font-semibold text-primary">{inr(i.amount)}</TableCell>
                            <TableCell><Badge variant="outline">{i.status}</Badge></TableCell>
                          </TableRow>
                        ))}</TableBody>
                      </Table>}
                    </CardContent></Card>
                  </TabsContent>

                  <TabsContent value="all">
                    <Card><CardContent className="p-0">
                      {loading ? <p className="p-6 text-sm text-muted-foreground">Loading…</p>
                      : incomes.length === 0 ? <p className="p-6 text-sm text-muted-foreground">No credits.</p>
                      : <Table>
                        <TableHeader><TableRow>
                          <TableHead>Date</TableHead><TableHead>Type</TableHead>
                          <TableHead>Description</TableHead><TableHead>Amount</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow></TableHeader>
                        <TableBody>{incomes.map(i => (
                          <TableRow key={i.id}>
                            <TableCell className="text-sm">{fmtDate(i.created_at)}</TableCell>
                            <TableCell><Badge variant="secondary">{i.type}</Badge></TableCell>
                            <TableCell className="text-sm">{i.description || "—"}</TableCell>
                            <TableCell className="font-semibold">{inr(i.amount)}</TableCell>
                            <TableCell><Badge variant="outline">{i.status}</Badge></TableCell>
                          </TableRow>
                        ))}</TableBody>
                      </Table>}
                    </CardContent></Card>
                  </TabsContent>
                </Tabs>
              </>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default AdminPVHistory;
