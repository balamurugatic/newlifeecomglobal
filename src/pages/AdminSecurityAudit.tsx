import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { ScrollText, Download, Search } from "lucide-react";

const AdminSecurityAudit = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("admin_activity_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500);
      setLogs(data || []);
      setLoading(false);
    })();
  }, []);

  const filtered = logs.filter((l) =>
    !search ||
    (l.action || "").toLowerCase().includes(search.toLowerCase()) ||
    (l.target_type || "").toLowerCase().includes(search.toLowerCase()) ||
    JSON.stringify(l.metadata || {}).toLowerCase().includes(search.toLowerCase())
  );

  const exportCsv = () => {
    const header = "time,admin_id,action,target_type,target_id,metadata\n";
    const rows = filtered.map((l) =>
      [l.created_at, l.admin_id, l.action, l.target_type || "", l.target_id || "", JSON.stringify(l.metadata || {}).replace(/"/g, '""')]
        .map((v) => `"${v}"`).join(",")
    ).join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `audit-logs-${Date.now()}.csv`;
    a.click();
  };

  return (
    <AdminLayout>
      <div className="p-6 max-w-6xl mx-auto space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="font-display text-2xl font-bold flex items-center gap-2"><ScrollText className="text-primary" /> Audit Logs</h1>
          <Button variant="outline" onClick={exportCsv}><Download className="w-4 h-4 mr-1" /> Export CSV</Button>
        </div>

        <Card>
          <CardContent className="p-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Search action / target / metadata..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left">
                <tr>
                  <th className="p-3">Time</th>
                  <th className="p-3">Action</th>
                  <th className="p-3">Target</th>
                  <th className="p-3">Admin</th>
                  <th className="p-3">Metadata</th>
                </tr>
              </thead>
              <tbody>
                {loading ? <tr><td colSpan={5} className="p-6 text-center">Loading...</td></tr> :
                  filtered.length === 0 ? <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">No logs.</td></tr> :
                  filtered.map((l) => (
                    <tr key={l.id} className="border-t">
                      <td className="p-3 text-xs whitespace-nowrap">{new Date(l.created_at).toLocaleString()}</td>
                      <td className="p-3 font-medium">{l.action}</td>
                      <td className="p-3 text-xs">{l.target_type && <span>{l.target_type}<br /><span className="text-muted-foreground">{l.target_id}</span></span>}</td>
                      <td className="p-3 text-xs text-muted-foreground">{(l.admin_id || "").slice(0, 8)}</td>
                      <td className="p-3 text-xs"><pre className="text-[10px] max-w-xs overflow-hidden truncate">{JSON.stringify(l.metadata || {})}</pre></td>
                    </tr>
                  ))
                }
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
};

export default AdminSecurityAudit;
