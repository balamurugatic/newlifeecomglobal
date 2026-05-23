import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Activity, TrendingUp, Package } from "lucide-react";

type Order = {
  id: string;
  order_number: string;
  total: number;
  total_pv: number;
  pv_credited: boolean;
  payment_status: string;
  created_at: string;
};

type Income = {
  id: string;
  type: string;
  amount: number;
  description: string | null;
  status: string;
  from_user_id: string | null;
  from_order_id: string | null;
  created_at: string;
};

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
const inr = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

const UserPVHistory = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [{ data: o }, { data: inc }] = await Promise.all([
        supabase
          .from("orders")
          .select("id, order_number, total, total_pv, pv_credited, payment_status, created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("mlm_income")
          .select("id, type, amount, description, status, from_user_id, from_order_id, created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
      ]);
      setOrders((o as Order[]) || []);
      setIncomes((inc as Income[]) || []);
      setLoading(false);
    })();
  }, [user]);

  const totalSelfPV = orders.filter(o => o.pv_credited).reduce((s, o) => s + Number(o.total_pv || 0), 0);
  const matchingIncome = incomes.filter(i => i.type === "binary_matching").reduce((s, i) => s + Number(i.amount), 0);
  const totalCredits = incomes.reduce((s, i) => s + Number(i.amount), 0);

  return (
    <UserDashboardLayout>
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-8 space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
            <Activity className="w-6 h-6" /> PV / BV Transaction History
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Every PV credited from your orders, BV added to your binary tree, and matching results.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center gap-2 text-muted-foreground text-sm"><Package className="w-4 h-4" /> Total PV from My Orders</div>
              <p className="text-2xl font-bold mt-2">{totalSelfPV.toLocaleString("en-IN")} PV</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center gap-2 text-muted-foreground text-sm"><TrendingUp className="w-4 h-4" /> Binary Matching Income</div>
              <p className="text-2xl font-bold mt-2 text-primary">{inr(matchingIncome)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center gap-2 text-muted-foreground text-sm"><Activity className="w-4 h-4" /> Total Credits Logged</div>
              <p className="text-2xl font-bold mt-2">{inr(totalCredits)}</p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="orders" className="space-y-4">
          <TabsList>
            <TabsTrigger value="orders">My Order PV</TabsTrigger>
            <TabsTrigger value="matching">Matching Results</TabsTrigger>
            <TabsTrigger value="all">All MLM Credits</TabsTrigger>
          </TabsList>

          <TabsContent value="orders">
            <Card>
              <CardHeader><CardTitle className="text-base">PV from My Own Orders</CardTitle></CardHeader>
              <CardContent className="p-0">
                {loading ? (
                  <p className="p-6 text-sm text-muted-foreground">Loading…</p>
                ) : orders.length === 0 ? (
                  <p className="p-6 text-sm text-muted-foreground">No orders yet.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Order #</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>PV</TableHead>
                        <TableHead>Payment</TableHead>
                        <TableHead>BV Credited</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {orders.map(o => (
                        <TableRow key={o.id}>
                          <TableCell className="text-sm">{fmtDate(o.created_at)}</TableCell>
                          <TableCell className="font-mono text-xs">{o.order_number}</TableCell>
                          <TableCell>{inr(o.total)}</TableCell>
                          <TableCell className="font-semibold">{Number(o.total_pv || 0).toLocaleString("en-IN")}</TableCell>
                          <TableCell>
                            <Badge variant={o.payment_status === "paid" ? "default" : "secondary"}>
                              {o.payment_status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {o.pv_credited
                              ? <Badge className="bg-green-600 hover:bg-green-600">Credited</Badge>
                              : <Badge variant="outline">Pending</Badge>}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="matching">
            <Card>
              <CardHeader><CardTitle className="text-base">Binary Matching Credits</CardTitle></CardHeader>
              <CardContent className="p-0">
                {loading ? (
                  <p className="p-6 text-sm text-muted-foreground">Loading…</p>
                ) : incomes.filter(i => i.type === "binary_matching").length === 0 ? (
                  <p className="p-6 text-sm text-muted-foreground">No matching income yet.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {incomes.filter(i => i.type === "binary_matching").map(i => (
                        <TableRow key={i.id}>
                          <TableCell className="text-sm">{fmtDate(i.created_at)}</TableCell>
                          <TableCell className="text-sm">{i.description || "Pair matching"}</TableCell>
                          <TableCell className="font-semibold text-primary">{inr(i.amount)}</TableCell>
                          <TableCell><Badge variant="outline">{i.status}</Badge></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="all">
            <Card>
              <CardHeader><CardTitle className="text-base">All MLM Credit Transactions</CardTitle></CardHeader>
              <CardContent className="p-0">
                {loading ? (
                  <p className="p-6 text-sm text-muted-foreground">Loading…</p>
                ) : incomes.length === 0 ? (
                  <p className="p-6 text-sm text-muted-foreground">No credits yet.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {incomes.map(i => (
                        <TableRow key={i.id}>
                          <TableCell className="text-sm">{fmtDate(i.created_at)}</TableCell>
                          <TableCell><Badge variant="secondary">{i.type}</Badge></TableCell>
                          <TableCell className="text-sm">{i.description || "—"}</TableCell>
                          <TableCell className="font-semibold">{inr(i.amount)}</TableCell>
                          <TableCell><Badge variant="outline">{i.status}</Badge></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </UserDashboardLayout>
  );
};

export default UserPVHistory;
