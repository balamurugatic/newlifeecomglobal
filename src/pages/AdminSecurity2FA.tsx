import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { ShieldCheck, Download, ShieldX, Loader2 } from "lucide-react";

const AdminSecurity2FA = () => {
  const { user, session } = useAuth();
  const { toast } = useToast();
  const [status, setStatus] = useState<{ enabled: boolean } | null>(null);
  const [setupData, setSetupData] = useState<{ qr: string; secret: string; backup_codes: string[] } | null>(null);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  const loadStatus = async () => {
    if (!user) return;
    const { data } = await supabase.from("admin_2fa").select("enabled").eq("user_id", user.id).maybeSingle();
    setStatus({ enabled: !!data?.enabled });
  };

  useEffect(() => { loadStatus(); }, [user]);

  const startSetup = async () => {
    setLoading(true);
    const { data, error } = await supabase.functions.invoke("admin-2fa-setup");
    setLoading(false);
    if (error || data?.error) {
      toast({ title: "Setup failed", description: error?.message || data?.error, variant: "destructive" });
      return;
    }
    setSetupData(data);
  };

  const verifyEnroll = async () => {
    if (!code) return;
    setLoading(true);
    const { data, error } = await supabase.functions.invoke("admin-2fa-verify", { body: { code, mode: "enroll" } });
    setLoading(false);
    if (error || data?.error) {
      toast({ title: "Invalid code", variant: "destructive" });
      return;
    }
    toast({ title: "2FA enabled" });
    sessionStorage.setItem("admin_2fa_passed_at", String(Date.now()));
    setSetupData(null);
    setCode("");
    loadStatus();
  };

  const downloadCodes = () => {
    if (!setupData) return;
    const blob = new Blob([`NEWLIFE Admin 2FA Backup Codes\n\n${setupData.backup_codes.join("\n")}\n\nKeep these safe. Each code works once.`], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "newlife-2fa-backup-codes.txt";
    a.click();
  };

  return (
    <AdminLayout>
      <div className="p-6 max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2"><ShieldCheck className="text-primary" /> Two-Factor Authentication</h1>
          <p className="text-sm text-muted-foreground">Protect your admin account with an authenticator app (Google Authenticator, Authy, 1Password).</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              Status:
              {status?.enabled ? (
                <span className="text-emerald-600 text-sm">Enabled ✓</span>
              ) : (
                <span className="text-amber-600 text-sm">Not enabled</span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {!setupData && !status?.enabled && (
              <Button onClick={startSetup} disabled={loading}>
                {loading && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
                Start 2FA Setup
              </Button>
            )}
            {status?.enabled && !setupData && (
              <p className="text-sm">2FA is active. You'll be prompted for a code at sign-in.</p>
            )}

            {setupData && (
              <div className="space-y-4">
                <div>
                  <p className="text-sm font-semibold mb-2">1. Scan this QR code with your authenticator app:</p>
                  <img src={setupData.qr} alt="2FA QR" className="w-48 h-48 border rounded-lg" />
                  <p className="text-xs text-muted-foreground mt-1">Or enter the secret manually: <code className="bg-muted px-1 rounded">{setupData.secret}</code></p>
                </div>
                <div>
                  <p className="text-sm font-semibold mb-2">2. Save backup codes (download & store securely):</p>
                  <div className="grid grid-cols-2 gap-1 text-xs font-mono bg-muted/40 p-3 rounded-lg">
                    {setupData.backup_codes.map((c) => <div key={c}>{c}</div>)}
                  </div>
                  <Button variant="outline" size="sm" className="mt-2" onClick={downloadCodes}><Download className="w-3.5 h-3.5 mr-1" /> Download codes</Button>
                </div>
                <div>
                  <p className="text-sm font-semibold mb-2">3. Enter the 6-digit code from your app to confirm:</p>
                  <div className="flex gap-2">
                    <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456" maxLength={6} className="w-32 font-mono text-lg tracking-widest" />
                    <Button onClick={verifyEnroll} disabled={loading || code.length !== 6}>Verify & Enable</Button>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
};

export default AdminSecurity2FA;
