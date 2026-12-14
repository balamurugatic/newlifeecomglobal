import AdminLayout from "@/components/admin/AdminLayout";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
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

const AdminEpinLogs = () => {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterAction, setFilterAction] = useState("all");

  const fetchLogs = async () => {
    let q = supabase.from("epin_transaction_log").select("*").order("created_at", { ascending: false }).limit(500);
    if (filterAction !== "all") q = q.eq("action", filterAction);
    const { data } = await q;
    setLogs(data || []);
    setLoading(false);
  };

  useEffect(() => { fetchLogs(); }, [filterAction]);

  const exportCSV = () => {
    if (logs.length === 0) { toast({ title: "No data to export", variant: "destructive" }); return; }
    const headers = ["Date", "Time", "Action", "From", "To", "Notes"];
    const rows = logs.map(l => {
      const d = new Date(l.created_at);
      return [d.toLocaleDateString(), d.toLocaleTimeString(), l.action, l.from_entity || "", l.to_entity || "", l.notes || ""].map(v => { let t = String(v ?? ""); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; }).join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `epin-logs-${Date.now()}.csv`; a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Exported successfully" });
  };

  const actionColor = (a: string) => {
    if (a === "generated") return "default" as const;
    if (a === "transferred") return "secondary" as const;
    if (a === "locked") return "destructive" as const;
    return "outline" as const;
  };

  return (
    <AdminLayout>
      <div className="p-4 md:p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Transaction History</h1>
            <p className="text-sm text-muted-foreground">Full audit log of all E-PIN actions</p>
          </div>
          <Button variant="outline" onClick={exportCSV}><Download className="w-4 h-4 mr-2" /> Export CSV</Button>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <History className="w-4 h-4 text-muted-foreground" />
              <Select value={filterAction} onValueChange={setFilterAction}>
                <SelectTrigger className="w-48"><SelectValue placeholder="Filter action" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Actions</SelectItem>
                  <SelectItem value="generated">Generated</SelectItem>
                  <SelectItem value="transferred">Transferred</SelectItem>
                  <SelectItem value="locked">Locked</SelectItem>
                  <SelectItem value="unlocked">Unlocked</SelectItem>
                  <SelectItem value="used">Used</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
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
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No logs found</TableCell></TableRow>
                ) : logs.map(l => (
                  <TableRow key={l.id}>
                    <TableCell className="text-xs whitespace-nowrap">{new Date(l.created_at).toLocaleString()}</TableCell>
                    <TableCell><Badge variant={actionColor(l.action)} className="capitalize">{l.action}</Badge></TableCell>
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
    </AdminLayout>
  );
};

export default AdminEpinLogs;
