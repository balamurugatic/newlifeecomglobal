import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Gift, Search, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { csvCell } from "@/lib/exportUtils";

type Txn = {
  id: string;
  amount: number;
  direction: string;
  event_type: string;
  description: string | null;
  created_at: string;
  package_type: string | null;
  referred_user_id: string | null;
  source_ref_id: string | null;
};

const statusColor = (direction: string, event: string) => {
  if (direction === "debit") return "bg-muted text-muted-foreground border-border";
  if (event === "admin_adjustment") return "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/30";
  return "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/30";
};

const UserAffiliateTransactions = () => {
  const { user } = useAuth();
  const [txns, setTxns] = useState<Txn[]>([]);
  const [refMap, setRefMap] = useState<Record<string, { name: string; code?: string }>>({});
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      if (!user) return;
      setLoading(true);
      const { data: t } = await supabase
        .from("direct_wallet_transactions")
        .select("*")
        .eq("user_id", user.id)
        .eq("direction", "credit")
        .order("created_at", { ascending: false });
      const list = (t || []) as Txn[];
      setTxns(list);
      const ids = Array.from(new Set(list.map(x => x.referred_user_id).filter(Boolean))) as string[];
      if (ids.length) {
        const [{ data: profs }, { data: tree }] = await Promise.all([
          supabase.from("profiles").select("user_id,full_name").in("user_id", ids),
          supabase.rpc("get_mlm_tree_public"),
        ]);
        const idSet = new Set(ids);
        const members = ((tree as any[]) || []).filter((mm: any) => idSet.has(mm.user_id));
        const m: Record<string, { name: string; code?: string }> = {};
        (profs || []).forEach((p: any) => { m[p.user_id] = { name: p.full_name }; });
        members.forEach((mm: any) => {
          m[mm.user_id] = { name: m[mm.user_id]?.name || "Member", code: mm.member_code };
        });
        setRefMap(m);
      }
      setLoading(false);
    };
    load();
  }, [user]);

  const filtered = txns.filter(t => {
    if (!search) return true;
    const q = search.toLowerCase();
    const ref = t.referred_user_id ? refMap[t.referred_user_id] : null;
    return (
      t.event_type.toLowerCase().includes(q) ||
      (t.package_type || "").toLowerCase().includes(q) ||
      (ref?.name || "").toLowerCase().includes(q) ||
      (ref?.code || "").toLowerCase().includes(q)
    );
  });

  const totalCredited = filtered.reduce((s, t) => s + Number(t.amount || 0), 0);

  const exportCsv = () => {
    const rows = [
      ["Date", "Event", "Package", "Referrer Name", "Referrer Code", "Amount", "Status", "Description"],
      ...filtered.map(t => {
        const ref = t.referred_user_id ? refMap[t.referred_user_id] : null;
        return [
          new Date(t.created_at).toLocaleString(),
          t.event_type,
          t.package_type || "",
          ref?.name || "",
          ref?.code || "",
          String(t.amount),
          "Credited",
          (t.description || "").replace(/,/g, " "),
        ];
      }),
    ];
    const csv = rows.map(r => r.map(csvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `affiliate-transactions-${Date.now()}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <UserDashboardLayout>
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <Gift className="w-6 h-6 text-primary" /> Affiliate Wallet Transactions
          </h1>
          <Button variant="outline" onClick={exportCsv} disabled={!filtered.length}>
            <Download className="w-4 h-4 mr-1" /> Export CSV
          </Button>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="p-5">
              <p className="text-xs text-muted-foreground">Total Credited (filtered)</p>
              <p className="text-2xl font-bold text-primary">₹{totalCredited.toFixed(2)}</p>
            </CardContent>
          </Card>
          <Card><CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Transactions</p>
            <p className="text-2xl font-bold">{filtered.length}</p>
          </CardContent></Card>
          <Card><CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Unique Referrers</p>
            <p className="text-2xl font-bold">
              {new Set(filtered.map(t => t.referred_user_id).filter(Boolean)).size}
            </p>
          </CardContent></Card>
        </div>

        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="relative max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by referrer, code, event, package..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            {loading ? (
              <p className="text-center py-8 text-muted-foreground">Loading...</p>
            ) : filtered.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground">
                No commission transactions yet. Share your affiliate link to start earning!
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Source Referrer</TableHead>
                      <TableHead>Event</TableHead>
                      <TableHead>Package</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map(t => {
                      const ref = t.referred_user_id ? refMap[t.referred_user_id] : null;
                      return (
                        <TableRow key={t.id}>
                          <TableCell className="text-xs whitespace-nowrap">
                            {new Date(t.created_at).toLocaleDateString()}
                            <div className="text-[10px] text-muted-foreground">
                              {new Date(t.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </div>
                          </TableCell>
                          <TableCell>
                            {ref ? (
                              <div>
                                <p className="text-sm font-medium">{ref.name}</p>
                                {ref.code && <p className="text-[10px] text-muted-foreground">{ref.code}</p>}
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-xs capitalize">
                            {t.event_type.replace(/_/g, " ")}
                          </TableCell>
                          <TableCell className="text-xs">{t.package_type || "—"}</TableCell>
                          <TableCell className="text-right font-bold text-primary">
                            +₹{Number(t.amount).toFixed(2)}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={statusColor(t.direction, t.event_type)}>
                              Credited
                            </Badge>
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
      </div>
    </UserDashboardLayout>
  );
};

export default UserAffiliateTransactions;
