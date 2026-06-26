import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Wallet, Check, X, Eye } from "lucide-react";

const fmt = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

const AdminServiceCenterWallets = () => {
  const [commission, setCommission] = useState<number>(100);
  const [settingId, setSettingId] = useState<string | null>(null);
  const [savingComm, setSavingComm] = useState(false);
  const [requests, setRequests] = useState<any[]>([]);
  const [centers, setCenters] = useState<Record<string, any>>({});
  const [selected, setSelected] = useState<any | null>(null);
  const [notes, setNotes] = useState("");

  const loadAll = async () => {
    const [{ data: s }, { data: r }, { data: cs }] = await Promise.all([
      supabase.from("service_center_settings").select("*").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
      supabase.from("service_center_withdrawal_requests").select("*").order("created_at", { ascending: false }),
      supabase.from("service_centers").select("id, center_code, name, contact_number"),
    ]);
    if (s) { setCommission(Number((s as any).commission_per_epin)); setSettingId((s as any).id); }
    setRequests(r || []);
    const map: Record<string, any> = {};
    (cs || []).forEach((c: any) => { map[c.id] = c; });
    setCenters(map);
  };

  useEffect(() => { loadAll(); }, []);

  const saveCommission = async () => {
    setSavingComm(true);
    const { error } = settingId
      ? await supabase.from("service_center_settings").update({ commission_per_epin: commission }).eq("id", settingId)
      : await supabase.from("service_center_settings").insert({ commission_per_epin: commission });
    setSavingComm(false);
    if (error) return toast.error(error.message);
    toast.success("Commission updated");
    loadAll();
  };

  const process = async (action: "approve" | "reject") => {
    if (!selected) return;
    const { error } = await supabase.rpc("process_service_center_withdrawal", {
      p_request_id: selected.id, p_action: action, p_notes: notes || null,
    });
    if (error) return toast.error(error.message);
    toast.success(`Request ${action === "approve" ? "approved" : "rejected"}`);
    setSelected(null); setNotes(""); loadAll();
  };

  const statusVariant: Record<string, any> = { pending: "secondary", paid: "default", rejected: "destructive" };

  return (
    <AdminLayout>
      <div className="p-4 md:p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Service Center Wallets</h1>
          <p className="text-sm text-muted-foreground">E-PIN commission and withdrawal management</p>
        </div>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Wallet className="w-5 h-5" /> Commission Per E-PIN</CardTitle></CardHeader>
          <CardContent className="flex items-end gap-3 flex-wrap">
            <div>
              <Label>Amount (₹)</Label>
              <Input type="number" value={commission} onChange={(e) => setCommission(Number(e.target.value))} className="w-40" />
            </div>
            <Button onClick={saveCommission} disabled={savingComm}>{savingComm ? "Saving..." : "Save"}</Button>
            <p className="text-xs text-muted-foreground ml-auto">Applied to every new E-PIN activation by a service center.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-lg">Withdrawal Requests</CardTitle></CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Date</TableHead><TableHead>Center</TableHead><TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead><TableHead>Action</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {requests.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No requests</TableCell></TableRow>
                ) : requests.map(r => {
                  const c = centers[r.center_id];
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="text-xs">{new Date(r.created_at).toLocaleString()}</TableCell>
                      <TableCell><div className="font-medium">{c?.name || "—"}</div><div className="text-xs text-muted-foreground">{c?.center_code}</div></TableCell>
                      <TableCell className="text-right font-semibold">{fmt(r.amount)}</TableCell>
                      <TableCell><Badge variant={statusVariant[r.status] || "outline"} className="capitalize">{r.status}</Badge></TableCell>
                      <TableCell>
                        <Button size="sm" variant="outline" onClick={() => { setSelected(r); setNotes(r.admin_notes || ""); }}>
                          <Eye className="w-3 h-3 mr-1" /> View
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Dialog open={!!selected} onOpenChange={(o) => { if (!o) setSelected(null); }}>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>Withdrawal Request</DialogTitle></DialogHeader>
            {selected && (
              <div className="space-y-3 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Center</span><span className="font-medium">{centers[selected.center_id]?.name}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Amount</span><span className="font-bold">{fmt(selected.amount)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Status</span><Badge variant={statusVariant[selected.status]} className="capitalize">{selected.status}</Badge></div>
                {selected.bank_snapshot && (
                  <div className="rounded-md border p-3 space-y-1 bg-muted/30">
                    <p className="font-semibold mb-2">Bank Details</p>
                    <div className="grid grid-cols-2 gap-y-1 text-xs">
                      <span className="text-muted-foreground">Account Holder</span><span>{selected.bank_snapshot.account_holder}</span>
                      <span className="text-muted-foreground">Bank</span><span>{selected.bank_snapshot.bank_name}</span>
                      <span className="text-muted-foreground">A/C No.</span><span className="font-mono">{selected.bank_snapshot.account_number}</span>
                      <span className="text-muted-foreground">IFSC</span><span className="font-mono">{selected.bank_snapshot.ifsc_code}</span>
                      {selected.bank_snapshot.upi_id && (<><span className="text-muted-foreground">UPI</span><span>{selected.bank_snapshot.upi_id}</span></>)}
                    </div>
                  </div>
                )}
                <div>
                  <Label>Notes</Label>
                  <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} disabled={selected.status !== "pending"} />
                </div>
              </div>
            )}
            {selected?.status === "pending" && (
              <DialogFooter>
                <Button variant="destructive" onClick={() => process("reject")}><X className="w-4 h-4 mr-1" /> Reject</Button>
                <Button onClick={() => process("approve")}><Check className="w-4 h-4 mr-1" /> Approve & Mark Paid</Button>
              </DialogFooter>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
};

export default AdminServiceCenterWallets;
