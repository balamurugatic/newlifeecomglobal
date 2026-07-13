import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AlertTriangle, Loader2, ShieldAlert, Database, History } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

type LogRow = {
  id: string;
  admin_name: string | null;
  admin_code: string | null;
  backup_id: string | null;
  records_reset: any;
  status: string;
  error_message: string | null;
  reset_orders: boolean;
  created_at: string;
};

export default function AdminBusinessReset() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [notes, setNotes] = useState("");
  const [resetOrders, setResetOrders] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [running, setRunning] = useState(false);

  const loadLogs = async () => {
    setLoadingLogs(true);
    const { data } = await supabase
      .from("business_reset_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    setLogs((data as LogRow[]) || []);
    setLoadingLogs(false);
  };

  useEffect(() => { loadLogs(); }, []);

  const runReset = async () => {
    if (!user?.email) return;
    if (confirmText !== "RESET") {
      toast({ title: "Type RESET to confirm", variant: "destructive" });
      return;
    }
    if (!password) {
      toast({ title: "Admin password required", variant: "destructive" });
      return;
    }
    setRunning(true);

    // 1) Re-authenticate the admin with password
    const { error: authErr } = await supabase.auth.signInWithPassword({
      email: user.email,
      password,
    });
    if (authErr) {
      setRunning(false);
      toast({ title: "Password verification failed", description: authErr.message, variant: "destructive" });
      return;
    }

    // 2) Call reset RPC (creates backup + wipes in a single transaction)
    const { data, error } = await supabase.rpc("admin_reset_business_volume", {
      p_reset_orders: resetOrders,
      p_notes: notes || null,
    });

    setRunning(false);
    setConfirmOpen(false);
    setPassword("");
    setConfirmText("");
    setNotes("");
    setResetOrders(false);

    if (error) {
      toast({ title: "Reset failed — all changes rolled back", description: error.message, variant: "destructive" });
      return;
    }

    toast({
      title: "Business Volume and Income have been reset successfully.",
      description: `The system is ready for fresh PV entries. Backup ID: ${(data as any)?.backup_id?.slice(0, 8)}…`,
    });
    loadLogs();
  };

  return (
    <AdminLayout>
      <div className="p-6 max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 text-destructive" />
            Business Reset Utility
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Reset all PV, BV, pair matching and income calculations. Member IDs, sponsors, placement, KYC,
            profiles and login credentials remain fully intact.
          </p>
        </div>

        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="w-5 h-5" /> Danger Zone
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid md:grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg border p-3 bg-muted/30">
                <p className="font-semibold mb-1">Will be reset to zero</p>
                <ul className="list-disc pl-5 space-y-0.5 text-muted-foreground">
                  <li>Left / Right / Total / Carry-Forward PV & BV</li>
                  <li>Direct Referral, Pair Matching, Leadership, Rank, Royalty income</li>
                  <li>Wallet, Direct, Repurchase & Affiliate wallet balances</li>
                  <li>All matching / commission / business volume history</li>
                </ul>
              </div>
              <div className="rounded-lg border p-3 bg-muted/30">
                <p className="font-semibold mb-1">Will NOT be touched</p>
                <ul className="list-disc pl-5 space-y-0.5 text-muted-foreground">
                  <li>Member IDs, sponsor & placement, binary tree</li>
                  <li>Profile, KYC, bank details, login credentials</li>
                  <li>Registration date & package details</li>
                  <li>Orders (unless the option below is selected)</li>
                </ul>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Optional notes (stored in backup)</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Reason for reset…" />
            </div>

            <label className="flex items-start gap-2 text-sm">
              <Checkbox checked={resetOrders} onCheckedChange={(v) => setResetOrders(!!v)} />
              <span>
                Also mark all existing orders as un-credited (<code>pv_credited = false</code>) so future PV can be
                recalculated cleanly. Orders themselves are NOT deleted.
              </span>
            </label>

            <Button
              variant="destructive"
              onClick={() => setConfirmOpen(true)}
              className="w-full md:w-auto"
            >
              <AlertTriangle className="w-4 h-4 mr-2" />
              Reset Business Volume & Income
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="w-5 h-5" /> Reset History
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loadingLogs ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading…
              </div>
            ) : logs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No resets have been performed yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left border-b">
                    <tr>
                      <th className="py-2 pr-3">Date / Time</th>
                      <th className="py-2 pr-3">Admin</th>
                      <th className="py-2 pr-3">Records</th>
                      <th className="py-2 pr-3">Orders</th>
                      <th className="py-2 pr-3">Backup</th>
                      <th className="py-2 pr-3">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((l) => (
                      <tr key={l.id} className="border-b last:border-none">
                        <td className="py-2 pr-3">{format(new Date(l.created_at), "dd MMM yyyy, HH:mm:ss")}</td>
                        <td className="py-2 pr-3">
                          <div className="font-medium">{l.admin_name || "—"}</div>
                          <div className="text-xs text-muted-foreground">{l.admin_code || "—"}</div>
                        </td>
                        <td className="py-2 pr-3 text-xs">
                          <div>Members: {l.records_reset?.members_reset ?? 0}</div>
                          <div>Wallets: {l.records_reset?.wallets_reset ?? 0}</div>
                          <div>Income rows: {l.records_reset?.income_rows_deleted ?? 0}</div>
                          <div>Matching rows: {l.records_reset?.matching_rows_deleted ?? 0}</div>
                        </td>
                        <td className="py-2 pr-3">
                          {l.reset_orders ? <Badge variant="secondary">Flagged</Badge> : <span className="text-muted-foreground">—</span>}
                        </td>
                        <td className="py-2 pr-3">
                          <span className="inline-flex items-center gap-1 text-xs font-mono">
                            <Database className="w-3 h-3" />
                            {l.backup_id ? l.backup_id.slice(0, 8) + "…" : "—"}
                          </span>
                        </td>
                        <td className="py-2 pr-3">
                          {l.status === "success" ? (
                            <Badge className="bg-emerald-600 hover:bg-emerald-600">Success</Badge>
                          ) : (
                            <Badge variant="destructive">{l.status}</Badge>
                          )}
                          {l.error_message && (
                            <div className="text-xs text-destructive mt-1 max-w-xs truncate" title={l.error_message}>
                              {l.error_message}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle /> Warning!
            </AlertDialogTitle>
            <AlertDialogDescription>
              This action will permanently reset all business volume and income calculations.
              Member IDs and account information will remain safe. <strong>This action cannot be undone.</strong>
              A full backup snapshot will be stored before the reset runs.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="space-y-3">
            <div>
              <Label>Type <code className="font-mono">RESET</code> to confirm</Label>
              <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="RESET" />
            </div>
            <div>
              <Label>Confirm your admin password</Label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={running}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); runReset(); }}
              disabled={running || confirmText !== "RESET" || !password}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {running && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Yes, Reset Everything
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}
