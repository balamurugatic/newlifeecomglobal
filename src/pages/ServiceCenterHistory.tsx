import ServiceCenterLayout from "@/components/ServiceCenterLayout";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Download, History } from "lucide-react";
import { toast } from "@/hooks/use-toast";

type LogEntry = {
  id: string;
  action: string;
  from_entity: string | null;
  to_entity: string | null;
  notes: string | null;
  created_at: string;
};

const ServiceCenterHistory = () => {
  const { user } = useAuth();
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    supabase.from("epin_transaction_log").select("*")
      .eq("performed_by", user.id)
      .order("created_at", { ascending: false }).limit(200)
      .then(({ data }) => { setLogs(data || []); setLoading(false); });
  }, [user]);

  const exportCSV = () => {
    if (logs.length === 0) { toast({ title: "No data", variant: "destructive" }); return; }
    const rows = logs.map(l => {
      const d = new Date(l.created_at);
      return [d.toLocaleDateString(), d.toLocaleTimeString(), l.action, l.from_entity || "", l.to_entity || "", l.notes || ""].map(v => `"${v}"`).join(",");
    });
    const csv = ["Date,Time,Action,From,To,Notes", ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `history-${Date.now()}.csv`; a.click();
    toast({ title: "Exported" });
  };

  return (
    <ServiceCenterLayout>
      <div className="p-4 md:p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Transaction History</h1>
            <p className="text-sm text-muted-foreground">Log of all your E-PIN activities</p>
          </div>
          <Button variant="outline" onClick={exportCSV}><Download className="w-4 h-4 mr-2" /> Export CSV</Button>
        </div>

        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date & Time</TableHead><TableHead>Action</TableHead><TableHead>From</TableHead>
                  <TableHead>To</TableHead><TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8">Loading...</TableCell></TableRow>
                ) : logs.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    <History className="w-8 h-8 mx-auto mb-2" />No activity yet
                  </TableCell></TableRow>
                ) : logs.map(l => (
                  <TableRow key={l.id}>
                    <TableCell className="text-xs whitespace-nowrap">{new Date(l.created_at).toLocaleString()}</TableCell>
                    <TableCell><Badge variant={l.action === "used" ? "secondary" : "outline"} className="capitalize">{l.action}</Badge></TableCell>
                    <TableCell>{l.from_entity || "—"}</TableCell>
                    <TableCell>{l.to_entity || "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-xs truncate">{l.notes || "—"}</TableCell>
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

export default ServiceCenterHistory;
