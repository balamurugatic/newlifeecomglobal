import ServiceCenterLayout from "@/components/ServiceCenterLayout";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { KeyRound, Package, History, Wallet } from "lucide-react";

const fmt = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

const ServiceCenterDashboard = () => {
  const { user } = useAuth();
  const [centerId, setCenterId] = useState<string | null>(null);
  const [stats, setStats] = useState({ total: 0, available: 0, used: 0, locked: 0 });
  const [wallet, setWallet] = useState<any>(null);
  const [recentTransfers, setRecentTransfers] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    supabase.from("service_centers").select("id").eq("user_id", user.id).maybeSingle()
      .then(({ data }) => { if (data) setCenterId(data.id); });
  }, [user]);

  useEffect(() => {
    if (!centerId) return;
    const fetchStats = async () => {
      const { data: epins } = await supabase.from("epins").select("status, locked").eq("assigned_to_center", centerId);
      if (epins) {
        setStats({
          total: epins.length,
          available: epins.filter(e => e.status === "transferred" && !e.locked).length,
          used: epins.filter(e => e.status === "used").length,
          locked: epins.filter(e => e.locked).length,
        });
      }
      const { data: transfers } = await supabase.from("epin_transfers").select("*")
        .eq("to_center_id", centerId).order("created_at", { ascending: false }).limit(10);
      setRecentTransfers(transfers || []);
      const { data: w } = await supabase.from("service_center_wallets").select("*").eq("center_id", centerId).maybeSingle();
      setWallet(w);
    };
    fetchStats();
  }, [centerId]);

  const available = (wallet?.balance || 0) - (wallet?.locked_amount || 0);

  return (
    <ServiceCenterLayout>
      <div className="p-4 md:p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Overview of your E-PIN balance and activity</p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <Card className="border-primary/30">
            <CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground flex items-center gap-1"><Wallet className="w-4 h-4" /> Wallet Balance</CardTitle></CardHeader>
            <CardContent><p className="text-2xl font-bold text-primary">{fmt(wallet?.balance || 0)}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground">Available</CardTitle></CardHeader>
            <CardContent><p className="text-2xl font-bold">{fmt(available)}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground">Total Earned</CardTitle></CardHeader>
            <CardContent><p className="text-2xl font-bold">{fmt(wallet?.total_earned || 0)}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground">Withdrawn</CardTitle></CardHeader>
            <CardContent><p className="text-2xl font-bold">{fmt(wallet?.total_withdrawn || 0)}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground">E-PINs Used</CardTitle></CardHeader>
            <CardContent><p className="text-2xl font-bold">{wallet?.total_epins_used || 0}</p></CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground flex items-center gap-2"><Package className="w-4 h-4" /> Total Received</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold">{stats.total}</p></CardContent>
          </Card>
          <Card className="border-primary/30">
            <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground flex items-center gap-2"><KeyRound className="w-4 h-4" /> Available</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold text-primary">{stats.available}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Used</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold">{stats.used}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Locked</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold text-destructive">{stats.locked}</p></CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><History className="w-5 h-5" /> Recent Transfers Received</CardTitle></CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead><TableHead>Package</TableHead><TableHead>Count</TableHead><TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentTransfers.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">No transfers received yet</TableCell></TableRow>
                ) : recentTransfers.map(t => (
                  <TableRow key={t.id}>
                    <TableCell className="text-xs">{new Date(t.created_at).toLocaleString()}</TableCell>
                    <TableCell><Badge variant="outline" className="capitalize">{t.package_type || "—"}</Badge></TableCell>
                    <TableCell className="font-bold">{t.epin_count}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{t.notes || "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </ServiceCenterLayout>
  );
};

export default ServiceCenterDashboard;
