import ServiceCenterLayout from "@/components/ServiceCenterLayout";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

const fmt = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const color: Record<string, string> = { pending: "secondary", paid: "default", rejected: "destructive", approved: "default" };

const ServiceCenterWithdrawals = () => {
  const { user } = useAuth();
  const [rows, setRows] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: sc } = await supabase.from("service_centers").select("id").eq("user_id", user.id).maybeSingle();
      if (!sc) return;
      const { data } = await supabase.from("service_center_withdrawal_requests").select("*").eq("center_id", sc.id).order("created_at", { ascending: false });
      setRows(data || []);
    })();
  }, [user]);

  return (
    <ServiceCenterLayout>
      <div className="p-4 md:p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Withdrawal History</h1>
          <p className="text-sm text-muted-foreground">All your withdrawal requests</p>
        </div>
        <Card>
          <CardHeader><CardTitle className="text-lg">Requests</CardTitle></CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Date</TableHead><TableHead className="text-right">Amount</TableHead><TableHead>Status</TableHead><TableHead>Processed</TableHead><TableHead>Notes</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {rows.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No withdrawal requests yet</TableCell></TableRow>
                ) : rows.map(r => (
                  <TableRow key={r.id}>
                    <TableCell className="text-xs">{new Date(r.created_at).toLocaleString()}</TableCell>
                    <TableCell className="text-right font-semibold">{fmt(r.amount)}</TableCell>
                    <TableCell><Badge variant={(color[r.status] as any) || "outline"} className="capitalize">{r.status}</Badge></TableCell>
                    <TableCell className="text-xs">{r.processed_at ? new Date(r.processed_at).toLocaleString() : "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{r.admin_notes || "—"}</TableCell>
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

export default ServiceCenterWithdrawals;
