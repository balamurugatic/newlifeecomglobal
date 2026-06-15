import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Network, Plus, Trash2 } from "lucide-react";

const AdminSecurityIpAllowlist = () => {
  const [rules, setRules] = useState<any[]>([]);
  const [cidr, setCidr] = useState("");
  const [label, setLabel] = useState("");
  const { toast } = useToast();

  const load = async () => {
    const { data } = await supabase.from("admin_ip_allowlist").select("*").order("created_at", { ascending: false });
    setRules(data || []);
  };
  useEffect(() => { load(); }, []);

  const add = async () => {
    if (!cidr) return;
    const { error } = await supabase.from("admin_ip_allowlist").insert({ cidr, label, enabled: true });
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    setCidr(""); setLabel(""); load();
  };
  const toggle = async (id: string, enabled: boolean) => {
    await supabase.from("admin_ip_allowlist").update({ enabled }).eq("id", id);
    load();
  };
  const del = async (id: string) => {
    await supabase.from("admin_ip_allowlist").delete().eq("id", id);
    load();
  };

  return (
    <AdminLayout>
      <div className="p-6 max-w-3xl mx-auto space-y-4">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2"><Network className="text-primary" /> Admin IP Allowlist</h1>
          <p className="text-sm text-muted-foreground">If empty, all IPs allowed. Otherwise admin login is restricted to listed IPs/CIDRs (IPv4 only).</p>
        </div>

        <Card>
          <CardContent className="p-4 flex gap-2 flex-wrap">
            <Input placeholder="203.0.113.0/24 or 198.51.100.7" value={cidr} onChange={(e) => setCidr(e.target.value)} className="flex-1 min-w-[200px]" />
            <Input placeholder="Label (office, home...)" value={label} onChange={(e) => setLabel(e.target.value)} className="flex-1 min-w-[150px]" />
            <Button onClick={add}><Plus className="w-4 h-4 mr-1" /> Add</Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left">
                <tr><th className="p-3">CIDR</th><th className="p-3">Label</th><th className="p-3">Enabled</th><th className="p-3"></th></tr>
              </thead>
              <tbody>
                {rules.length === 0 ? <tr><td colSpan={4} className="p-6 text-center text-muted-foreground">No rules — unrestricted.</td></tr> :
                  rules.map((r) => (
                    <tr key={r.id} className="border-t">
                      <td className="p-3 font-mono">{r.cidr}</td>
                      <td className="p-3">{r.label || "—"}</td>
                      <td className="p-3"><Switch checked={r.enabled} onCheckedChange={(v) => toggle(r.id, v)} /></td>
                      <td className="p-3"><Button size="icon" variant="ghost" onClick={() => del(r.id)}><Trash2 className="w-4 h-4 text-red-600" /></Button></td>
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

export default AdminSecurityIpAllowlist;
