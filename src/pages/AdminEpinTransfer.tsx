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
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { findTransferMember } from "@/lib/epinTransferMember";
import { MAX_MEMBER_TRANSFER, transferQuantityError } from "@/lib/epinTransferQuantity";
import { Send, ArrowRight, History, Building2, User } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

type PackageOpt = { label: string; value: string; name: string; amount: number; pv: number };

type Center = { id: string; name: string; center_code: string };
type Transfer = {
  id: string; to_center_id: string | null; to_user_id: string | null;
  epin_count: number; package_type: string | null; notes: string | null; created_at: string;
  service_centers?: { name: string; center_code: string } | null;
};

const AdminEpinTransfer = () => {
  const { user } = useAuth();
  const [centers, setCenters] = useState<Center[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"center" | "member">("center");
  const [selectedCenter, setSelectedCenter] = useState("");
  const [memberCode, setMemberCode] = useState("");
  const [packages, setPackages] = useState<PackageOpt[]>([]);
  const [selectedPkg, setSelectedPkg] = useState("");
  const [transferCount, setTransferCount] = useState("1");
  const [notes, setNotes] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const [availableCount, setAvailableCount] = useState(0);
  const [resolvedMember, setResolvedMember] = useState<{ user_id: string; name: string; code: string } | null>(null);

  const fetchData = async () => {
    const [{ data: c }, { data: t }] = await Promise.all([
      supabase.from("service_centers").select("id, name, center_code").eq("status", "active"),
      supabase.from("epin_transfers").select("*, service_centers(name, center_code)").order("created_at", { ascending: false }).limit(50),
    ]);
    setCenters(c || []);
    setTransfers((t || []) as Transfer[]);
    setLoading(false);
  };

  const fetchPackages = async () => {
    const { data } = await supabase.from("packages" as any)
      .select("id,name,total_pv,total_dp,invoice_amount")
      .eq("active", true)
      .order("total_pv")
      .order("sort_order");
    const opts = ((data as any) || []).map((p: any) => ({
      label: p.name,
      value: p.id,
      name: p.name,
      amount: Number(p.invoice_amount || p.total_dp),
      pv: Number(p.total_pv),
    }));
    setPackages(opts);
    if (opts.length && !selectedPkg) setSelectedPkg(opts[0].value);
  };

  const fetchAvailable = async () => {
    if (!selectedPkg) { setAvailableCount(0); return; }
    const { count } = await supabase.from("epins").select("*", { count: "exact", head: true })
      .eq("status", "available").eq("locked", false).eq("package_id", selectedPkg);
    setAvailableCount(count || 0);
  };

  useEffect(() => { fetchData(); fetchPackages(); }, []);
  useEffect(() => { fetchAvailable(); }, [selectedPkg]);

  const resolveMember = async () => {
    if (!memberCode.trim()) { setResolvedMember(null); return; }
    try {
      const found = await findTransferMember(supabase, memberCode);
      if (!found) { setResolvedMember(null); toast({ title: "Member not found", variant: "destructive" }); return; }
      setResolvedMember(found);
    } catch (e: any) {
      setResolvedMember(null);
      toast({ title: "Could not check Member ID", description: e?.message || "Please try again.", variant: "destructive" });
    }
  };

  const handleTransfer = () => {
    if (mode === "center" && !selectedCenter) return toast({ title: "Select a Service Center", variant: "destructive" });
    if (mode === "member" && !resolvedMember) return toast({ title: "Resolve member first", variant: "destructive" });
    const quantityError = transferQuantityError(transferCount, mode, availableCount);
    if (quantityError) return toast({ title: quantityError, variant: "destructive" });
    setConfirmOpen(true);
  };

  const confirmTransfer = async () => {
    const quantityError = transferQuantityError(transferCount, mode, availableCount);
    if (quantityError) {
      toast({ title: quantityError, variant: "destructive" });
      setConfirmOpen(false);
      return;
    }
    setTransferring(true);
    const count = Number(transferCount);

    const selectedPackage = packages.find((p) => p.value === selectedPkg);
    const { data: pins } = await supabase.from("epins").select("id, pin_code")
      .eq("status", "available").eq("locked", false).eq("package_id", selectedPkg).limit(count);

    if (!pins || pins.length < count) {
      toast({ title: "Not enough E-PINs", variant: "destructive" });
      setTransferring(false); setConfirmOpen(false); return;
    }

    const ids = pins.map(p => p.id);
    let toEntity = "";
    if (mode === "center") {
      const cn = centers.find(c => c.id === selectedCenter);
      toEntity = `${cn?.name} (${cn?.center_code})`;
      await supabase.from("epins").update({
        status: "transferred", transferred_at: new Date().toISOString(),
        assigned_to_center: selectedCenter,
      }).in("id", ids);
    } else {
      toEntity = `${resolvedMember!.name} (${resolvedMember!.code})`;
      await supabase.from("epins").update({
        status: "transferred", transferred_at: new Date().toISOString(),
        assigned_to_user: resolvedMember!.user_id,
      }).in("id", ids);
    }

    await supabase.from("epin_transfers").insert({
      to_center_id: mode === "center" ? selectedCenter : null,
      to_user_id: mode === "member" ? resolvedMember!.user_id : null,
      epin_count: count, package_type: selectedPackage?.name || selectedPkg,
      notes: notes || null, transferred_by: user?.id,
    });

    await supabase.from("epin_transaction_log").insert({
      action: "transferred", from_entity: "Admin", to_entity: toEntity,
      performed_by: user?.id, notes: `${count} ${selectedPackage?.label || selectedPkg} E-PIN(s) to ${toEntity}`,
    });

    toast({ title: "Transfer Successful", description: `${count} E-PIN(s) → ${toEntity}` });
    setTransferring(false); setConfirmOpen(false);
    setNotes(""); setTransferCount("1"); setMemberCode(""); setResolvedMember(null);
    fetchData(); fetchAvailable();
  };

  return (
    <AdminLayout>
      <div className="p-4 md:p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">E-PIN Transfer</h1>
          <p className="text-sm text-muted-foreground">Transfer E-PINs to a Service Center or directly to a Member</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-1">
            <CardHeader><CardTitle className="flex items-center gap-2"><Send className="w-5 h-5" /> New Transfer</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <Tabs value={mode} onValueChange={(v) => setMode(v as "center" | "member")}>
                <TabsList className="grid grid-cols-2 w-full">
                  <TabsTrigger value="center"><Building2 className="w-4 h-4 mr-1" /> Service Center</TabsTrigger>
                  <TabsTrigger value="member"><User className="w-4 h-4 mr-1" /> Member</TabsTrigger>
                </TabsList>
                <TabsContent value="center" className="pt-3">
                  <Label>Service Center *</Label>
                  <Select value={selectedCenter} onValueChange={setSelectedCenter}>
                    <SelectTrigger><SelectValue placeholder="Select center..." /></SelectTrigger>
                    <SelectContent>{centers.map(c => <SelectItem key={c.id} value={c.id}>{c.name} ({c.center_code})</SelectItem>)}</SelectContent>
                  </Select>
                </TabsContent>
                <TabsContent value="member" className="pt-3 space-y-2">
                  <Label>Member Code *</Label>
                  <div className="flex gap-2">
                    <Input value={memberCode} onChange={e => setMemberCode(e.target.value)} placeholder="NL1, NL2..." />
                    <Button type="button" variant="outline" onClick={resolveMember}>Find</Button>
                  </div>
                  {resolvedMember && (
                    <div className="text-xs bg-primary/10 border border-primary/30 rounded p-2">
                      ✓ <strong>{resolvedMember.name}</strong> ({resolvedMember.code})
                    </div>
                  )}
                </TabsContent>
              </Tabs>

              <div><Label>Package Type</Label>
                <Select value={selectedPkg} onValueChange={setSelectedPkg}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{packages.map(p => <SelectItem key={p.value} value={p.value}>{p.label} · {p.pv.toLocaleString("en-IN")} PV · ₹{p.amount.toLocaleString("en-IN")}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <Card className="bg-muted/50">
                <CardContent className="py-3 text-center">
                  <p className="text-xs text-muted-foreground">Available Balance</p>
                  <p className="text-2xl font-bold text-primary">{availableCount}</p>
                  <p className="text-xs text-muted-foreground capitalize">{packages.find((p) => p.value === selectedPkg)?.label || selectedPkg} E-PINs</p>
                </CardContent>
              </Card>
              <div><Label htmlFor="transfer-quantity">Quantity</Label><Input id="transfer-quantity" type="number" value={transferCount} onChange={e => setTransferCount(e.target.value)} min={1} max={mode === "member" ? MAX_MEMBER_TRANSFER : undefined} step={1} />
                {mode === "member" && <p className="text-xs text-muted-foreground mt-1">Transfer 1–100 E-PINs to this Member ID at a time.</p>}
              </div>
              <div><Label>Notes (optional)</Label><Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Transfer notes..." /></div>
              <Button className="w-full" onClick={handleTransfer} disabled={transferring}>
                <ArrowRight className="w-4 h-4 mr-2" /> Transfer E-PINs
              </Button>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader><CardTitle className="flex items-center gap-2"><History className="w-5 h-5" /> Recent Transfers</CardTitle></CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead><TableHead>Destination</TableHead><TableHead>Package</TableHead>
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
                        {t.service_centers ? (
                          <><span className="font-medium flex items-center gap-1"><Building2 className="w-3 h-3" /> {t.service_centers.name}</span>
                            <span className="text-xs text-muted-foreground">{t.service_centers.center_code}</span></>
                        ) : t.to_user_id ? (
                          <span className="font-medium flex items-center gap-1"><User className="w-3 h-3" /> Member</span>
                        ) : "—"}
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
              Transfer <strong>{transferCount}</strong> <span className="capitalize">{selectedPkg}</span> E-PIN(s) to{" "}
              <strong>
                {mode === "center"
                  ? centers.find(c => c.id === selectedCenter)?.name
                  : `${resolvedMember?.name} (${resolvedMember?.code})`}
              </strong>?
              This cannot be undone.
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
