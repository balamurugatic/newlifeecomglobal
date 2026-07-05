import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ShieldCheck, RefreshCw } from "lucide-react";

type Row = {
  id: string;
  target_table: string;
  target_row_id: string;
  target_user_id: string;
  changed_by: string | null;
  old_status: string | null;
  new_status: string | null;
  old_rejection_reason: string | null;
  new_rejection_reason: string | null;
  changed_at: string;
};

const statusColor = (s: string | null) => {
  if (!s) return "secondary";
  if (s === "approved") return "default";
  if (s === "rejected") return "destructive";
  return "outline";
};

const AdminVerificationAudit = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<"all" | "user_bank_details" | "user_kyc">("all");
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    let q = supabase.from("verification_status_audit").select("*").order("changed_at", { ascending: false }).limit(500);
    if (filter !== "all") q = q.eq("target_table", filter);
    const { data } = await q;
    const list = (data || []) as Row[];
    setRows(list);

    const ids = Array.from(new Set([...list.map(r => r.target_user_id), ...list.map(r => r.changed_by).filter(Boolean)])) as string[];
    if (ids.length) {
      const { data: profs } = await supabase.from("profiles").select("user_id, full_name").in("user_id", ids);
      const map: Record<string, string> = {};
      (profs || []).forEach((p: any) => { map[p.user_id] = p.full_name || "—"; });
      setNames(map);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, [filter]);

  return (
    <AdminLayout>
      <div className="max-w-6xl mx-auto p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-primary" /> Verification Status Audit Log
          </h1>
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-1 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
        </div>

        <div className="flex gap-2">
          {(["all", "user_bank_details", "user_kyc"] as const).map(f => (
            <Button key={f} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)}>
              {f === "all" ? "All" : f === "user_bank_details" ? "Bank Details" : "KYC"}
            </Button>
          ))}
        </div>

        <Card>
          <CardHeader><CardTitle>Recent status changes ({rows.length})</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Member</TableHead>
                  <TableHead>Changed by</TableHead>
                  <TableHead>Status change</TableHead>
                  <TableHead>Rejection reason</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 && (
                  <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">No audit entries yet.</TableCell></TableRow>
                )}
                {rows.map(r => (
                  <TableRow key={r.id}>
                    <TableCell className="whitespace-nowrap text-xs">{new Date(r.changed_at).toLocaleString()}</TableCell>
                    <TableCell><Badge variant="outline">{r.target_table === "user_bank_details" ? "Bank" : "KYC"}</Badge></TableCell>
                    <TableCell className="text-sm">{names[r.target_user_id] || r.target_user_id.slice(0, 8)}</TableCell>
                    <TableCell className="text-sm">{r.changed_by ? (names[r.changed_by] || r.changed_by.slice(0, 8)) : <span className="text-muted-foreground">system</span>}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 text-xs">
                        <Badge variant={statusColor(r.old_status) as any}>{r.old_status || "—"}</Badge>
                        <span>→</span>
                        <Badge variant={statusColor(r.new_status) as any}>{r.new_status || "—"}</Badge>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs max-w-xs truncate" title={r.new_rejection_reason || ""}>
                      {r.new_rejection_reason || <span className="text-muted-foreground">—</span>}
                    </TableCell>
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

export default AdminVerificationAudit;
