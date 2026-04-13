import AdminLayout from "@/components/admin/AdminLayout";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { Send, ArrowRight, History } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

const PACKAGES = [
  { label: "Starter – ₹999", value: "starter" },
  { label: "Silver – ₹2999", value: "silver" },
  { label: "Gold – ₹4999", value: "gold" },
  { label: "Platinum – ₹9999", value: "platinum" },
];

type Center = { id: string; name: string; center_code: string };
type Transfer = {
  id: string;
  to_center_id: string;
  epin_count: number;
  package_type: string | null;
  notes: string | null;
  created_at: string;
  service_centers?: { name: string; center_code: string } | null;
};

const AdminEpinTransfer = () => {
  const { user } = useAuth();
  const [centers, setCenters] = useState<Center[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCenter, setSelectedCenter] = useState("");
  const [selectedPkg, setSelectedPkg] = useState("gold");
  const [transferCount, setTransferCount] = useState("5");
  const [notes, setNotes] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const [availableCount, setAvailableCount] = useState(0);

  const fetchData = async () => {
    const [{ data: c }, { data: t }] = await Promise.all([
      supabase.from("service_centers").select("id, name, center_code").eq("status", "active"),
      supabase.from("epin_transfers").select("*, service_centers(name, center_code)").order("created_at", { ascending: false }).limit(50),
    ]);
    setCenters(c || []);
    setTransfers((t || []) as Transfer[]);
    setLoading(false);
  };

  const fetchAvailable = async () => {
    const { count } = await supabase.from("epins").select("*", { count: "exact", head: true })
      .eq("status", "available").eq("locked", false).eq("package_type", selectedPkg);
    setAvailableCount(count || 0);
  };

  useEffect(() => { fetchData(); }, []);
  useEffect(() => { fetchAvailable(); }, [selectedPkg]);

  const handleTransfer = async () => {
    const count = parseInt(transferCount);
    if (!selectedCenter) { toast({ title: "Select a Service Center", variant: "destructive" }); return; }
    if (isNaN(count) || count < 1) { toast({ title: "Enter valid count", variant: "destructive" }); return; }
    if (count > availableCount) { toast({ title: `Only ${availableCount} available`, variant: "destructive" }); return; }
    setConfirmOpen(true);
  };

  const confirmTransfer = async () => {
    setTransferring(true);
    const count = parseInt(transferCount);
    const center = centers.find(c => c.id === selectedCenter);

    // Get available E-PINs
    const { data: pins } = await supabase.from("epins").select("id, pin_code")
      .eq("status", "available").eq("locked", false).eq("package_type", selectedPkg)
      .limit(count);

    if (!pins || pins.length < count) {
      toast({ title: "Not enough E-PINs available", variant: "destructive" });
      setTransferring(false);
      setConfirmOpen(false);
      return;
    }

    // Update E-PINs
    const ids = pins.map(p => p.id);
    await supabase.from("epins").update({
      status: "transferred", assigned_to_center: selectedCenter, transferred_at: new Date().toISOString(),
    }).in("id", ids);

    // Record transfer
    await supabase.from("epin_transfers").insert({
      to_center_id: selectedCenter, epin_count: count, package_type: selectedPkg,
      notes: notes || null, transferred_by: user?.id,
    });

    // Log
    await supabase.from("epin_transaction_log").insert({
      action: "transferred", from_entity: "Admin", to_entity: center?.name || "Service Center",
      performed_by: user?.id, notes: `Transferred ${count} ${selectedPkg} E-PINs to ${center?.name}`,
    });

    toast({ title: "Transfer Successful", description: `${count} E-PINs transferred to ${center?.name}` });
    setTransferring(false);
    setConfirmOpen(false);
    setNotes("");
    setTransferCount("5");
    fetchData();
    fetchAvailable();
  };

  return (
    <AdminLayout>
      <div className="p-4 md:p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">E-PIN Transfer</h1>
          <p className="text-sm text-muted-foreground">Transfer E-PINs to Service Centers</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Transfer Form */}
          <Card className="lg:col-span-1">
            <CardHeader><CardTitle className="flex items-center gap-2"><Send className="w-5 h-5" /> New Transfer</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div><Label>Service Center *</Label>
                <Select value={selectedCenter} onValueChange={setSelectedCenter}>
                  <SelectTrigger><SelectValue placeholder="Select center..." /></SelectTrigger>
                  <SelectContent>{centers.map(c => <SelectItem key={c.id} value={c.id}>{c.name} ({c.center_code})</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Package Type</Label>
                <Select value={selectedPkg} onValueChange={setSelectedPkg}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{PACKAGES.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <Card className="bg-muted/50">
                <CardContent className="py-3 text-center">
                  <p className="text-xs text-muted-foreground">Available Balance</p>
                  <p className="text-2xl font-bold text-primary">{availableCount}</p>
                  <p className="text-xs text-muted-foreground capitalize">{selectedPkg} E-PINs</p>
                </CardContent>
              </Card>
              <div><Label>Quantity</Label><Input type="number" value={transferCount} onChange={e => setTransferCount(e.target.value)} min={1} /></div>
              <div><Label>Notes (optional)</Label><Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Transfer notes..." /></div>
              <Button className="w-full" onClick={handleTransfer} disabled={transferring}>
                <ArrowRight className="w-4 h-4 mr-2" /> Transfer E-PINs
              </Button>
            </CardContent>
          </Card>

          {/* Transfer History */}
          <Card className="lg:col-span-2">
            <CardHeader><CardTitle className="flex items-center gap-2"><History className="w-5 h-5" /> Recent Transfers</CardTitle></CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead><TableHead>Service Center</TableHead><TableHead>Package</TableHead>
                    <TableHead>Count</TableHead><TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow><TableCell colSpan={5} className="text-center py-8">Loading...</TableCell></TableRow>
                  ) : transfers.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No transfers yet</TableCell></TableRow>
                  ) : transfers.map(t => (
                    <TableRow key={t.id}>
                      <TableCell className="text-xs">{new Date(t.created_at).toLocaleString()}</TableCell>
                      <TableCell>
                        <span className="font-medium">{t.service_centers?.name || "—"}</span>
                        <br /><span className="text-xs text-muted-foreground">{t.service_centers?.center_code}</span>
                      </TableCell>
                      <TableCell><Badge variant="outline" className="capitalize">{t.package_type || "—"}</Badge></TableCell>
                      <TableCell className="font-bold">{t.epin_count}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{t.notes || "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Transfer</AlertDialogTitle>
            <AlertDialogDescription>
              Transfer <strong>{transferCount}</strong> <span className="capitalize">{selectedPkg}</span> E-PINs to <strong>{centers.find(c => c.id === selectedCenter)?.name}</strong>?
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmTransfer} disabled={transferring}>{transferring ? "Transferring..." : "Confirm Transfer"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
};

export default AdminEpinTransfer;
