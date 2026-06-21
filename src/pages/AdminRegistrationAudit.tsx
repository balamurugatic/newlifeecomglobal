import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, FileWarning, RefreshCw } from "lucide-react";

type Log = {
  id: string;
  attempted_at: string;
  ip_address: string | null;
  user_agent: string | null;
  duplicate_field: string;
  attempted_email: string | null;
  attempted_mobile: string | null;
  attempted_pan: string | null;
  attempted_aadhaar: string | null;
  message: string | null;
};

const mask = (v: string | null) => {
  if (!v) return "—";
  if (v.length <= 4) return "•".repeat(v.length);
  return v.slice(0, 2) + "•".repeat(Math.max(0, v.length - 4)) + v.slice(-2);
};

const AdminRegistrationAudit = () => {
  const { user, isAdmin, loading } = useAuth();
  const nav = useNavigate();
  const [logs, setLogs] = useState<Log[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) nav("/admin/login");
  }, [user, isAdmin, loading, nav]);

  const load = async () => {
    setBusy(true);
    const { data } = await supabase
      .from("registration_audit_logs")
      .select("*")
      .order("attempted_at", { ascending: false })
      .limit(200);
    setLogs((data || []) as any);
    setBusy(false);
  };

  useEffect(() => { if (user && isAdmin) load(); }, [user, isAdmin]);

  if (loading) return <div className="min-h-screen flex items-center justify-center"><p>Loading…</p></div>;

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/admin/registration-policy"><Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4" /></Button></Link>
            <h1 className="font-display text-lg font-bold flex items-center gap-2">
              <FileWarning className="w-5 h-5" /> Registration Audit Logs
            </h1>
          </div>
          <Button size="sm" variant="outline" onClick={load} disabled={busy}>
            <RefreshCw className={`w-4 h-4 mr-1 ${busy ? "animate-spin" : ""}`} /> Refresh
          </Button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-8">
        <Card>
          <CardHeader><CardTitle className="text-base">Duplicate / blocked attempts (latest 200)</CardTitle></CardHeader>
          <CardContent>
            {logs.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">No duplicate attempts logged yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted-foreground border-b">
                      <th className="py-2 pr-3">Date</th>
                      <th className="py-2 pr-3">Field</th>
                      <th className="py-2 pr-3">Email</th>
                      <th className="py-2 pr-3">Mobile</th>
                      <th className="py-2 pr-3">PAN</th>
                      <th className="py-2 pr-3">Aadhaar</th>
                      <th className="py-2 pr-3">IP</th>
                      <th className="py-2 pr-3">Message</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map(l => (
                      <tr key={l.id} className="border-b last:border-0">
                        <td className="py-2 pr-3 text-xs whitespace-nowrap">{new Date(l.attempted_at).toLocaleString()}</td>
                        <td className="py-2 pr-3"><Badge variant="destructive">{l.duplicate_field}</Badge></td>
                        <td className="py-2 pr-3 text-xs">{mask(l.attempted_email)}</td>
                        <td className="py-2 pr-3 text-xs">{mask(l.attempted_mobile)}</td>
                        <td className="py-2 pr-3 text-xs">{mask(l.attempted_pan)}</td>
                        <td className="py-2 pr-3 text-xs">{mask(l.attempted_aadhaar)}</td>
                        <td className="py-2 pr-3 text-xs">{l.ip_address || "—"}</td>
                        <td className="py-2 pr-3 text-xs">{l.message || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AdminRegistrationAudit;
