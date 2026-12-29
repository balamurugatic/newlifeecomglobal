import ServiceCenterLayout from "@/components/ServiceCenterLayout";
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
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { toast } from "@/hooks/use-toast";
import { KeyRound, UserPlus, Filter } from "lucide-react";

type Epin = {
  id: string;
  pin_code: string;
  package_type: string;
  package_amount: number;
  package_pv: number | null;
  status: string;
  locked: boolean;
  used_by_user: string | null;
  created_at: string;
  used_at: string | null;
};

const ServiceCenterEpins = () => {
  const { user } = useAuth();
  const [centerId, setCenterId] = useState<string | null>(null);
  const [centerName, setCenterName] = useState("");
  const [epins, setEpins] = useState<Epin[]>([]);
  const [usedBy, setUsedBy] = useState<Record<string, { code: string; name: string }>>({});
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [assignOpen, setAssignOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [selectedEpin, setSelectedEpin] = useState<Epin | null>(null);
  const [assignUserId, setAssignUserId] = useState("");
  const [assigning, setAssigning] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase.from("service_centers").select("id, name").eq("user_id", user.id).maybeSingle()
      .then(({ data }) => { if (data) { setCenterId(data.id); setCenterName(data.name); } });
  }, [user]);

  const fetchEpins = async () => {
    if (!centerId) return;
    let q = supabase.from("epins").select("*").eq("assigned_to_center", centerId).order("created_at", { ascending: false });
    if (filterStatus === "available") q = q.eq("status", "transferred").eq("locked", false);
    else if (filterStatus === "used") q = q.eq("status", "used");
    else if (filterStatus === "locked") q = q.eq("locked", true);
    const { data } = await q;
    setEpins((data || []) as any);
    // Who joined with each used PIN: Member ID and name through the safe public lookups.
    const ids = Array.from(new Set((data || []).map((e: any) => e.used_by_user).filter(Boolean)));
    if (ids.length) {
      const [{ data: codes }, { data: names }] = await Promise.all([
        (supabase.rpc("get_mlm_tree_public") as any).select("user_id, member_code").in("user_id", ids),
        (supabase.rpc("get_mlm_profiles_public") as any).select("user_id, full_name").in("user_id", ids),
      ]);
      const map: Record<string, { code: string; name: string }> = {};
      (codes || []).forEach((c: any) => { map[c.user_id] = { code: c.member_code || "", name: "" }; });
      (names || []).forEach((n: any) => { map[n.user_id] = { code: map[n.user_id]?.code || "", name: n.full_name || "" }; });
      setUsedBy(map);
    }
    setLoading(false);
  };

  useEffect(() => { if (centerId) fetchEpins(); }, [centerId, filterStatus]);

  const openAssign = (epin: Epin) => {
    setSelectedEpin(epin);
    setAssignUserId("");
    setAssignOpen(true);
  };

  const handleAssign = () => {
    if (!assignUserId.trim()) { toast({ title: "Enter a User ID or mobile number", variant: "destructive" }); return; }
    setAssignOpen(false);
    setConfirmOpen(true);
  };

  const confirmAssign = async () => {
    if (!selectedEpin || !user) return;
    setAssigning(true);

    const { error } = await supabase.from("epins").update({
      status: "used",
      used_by_user: null, // We store as reference text since we may not have UUID
      used_at: new Date().toISOString(),
    }).eq("id", selectedEpin.id);

    if (error) {
      toast({ title: "Error assigning E-PIN", description: error.message, variant: "destructive" });
    } else {
      await supabase.from("epin_transaction_log").insert({
        epin_id: selectedEpin.id,
        action: "used",
        from_entity: centerName,
        to_entity: `User: ${assignUserId}`,
        performed_by: user.id,
        notes: `E-PIN ${selectedEpin.pin_code} assigned to user ${assignUserId} by ${centerName}`,
      });
      toast({ title: "E-PIN Assigned", description: `${selectedEpin.pin_code} assigned to ${assignUserId}` });
    }

    setAssigning(false);
    setConfirmOpen(false);
    setSelectedEpin(null);
    fetchEpins();
  };

  const available = epins.filter(e => e.status === "transferred" && !e.locked).length;

  const filtered = epins.filter(e => !search || e.pin_code.toLowerCase().includes(search.toLowerCase()));

  return (
    <ServiceCenterLayout>
      <div className="p-4 md:p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">My E-PINs</h1>
          <p className="text-sm text-muted-foreground">View and assign E-PINs to users</p>
        </div>

        <Card className="border-primary/30">
          <CardContent className="py-4 flex items-center gap-4">
            <KeyRound className="w-8 h-8 text-primary" />
            <div>
              <p className="text-sm text-muted-foreground">Available to Assign</p>
              <p className="text-3xl font-bold text-primary">{available}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap gap-3 items-center">
              <Filter className="w-4 h-4 text-muted-foreground" />
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All E-PINs</SelectItem>
                  <SelectItem value="available">Available</SelectItem>
                  <SelectItem value="used">Used</SelectItem>
                  <SelectItem value="locked">Locked</SelectItem>
                </SelectContent>
              </Select>
              <Input placeholder="Search PIN..." value={search} onChange={e => setSearch(e.target.value)} className="w-48" />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>PIN Code</TableHead><TableHead>Package</TableHead><TableHead>PV</TableHead><TableHead>Amount</TableHead>
                  <TableHead>Used By</TableHead><TableHead>Status</TableHead><TableHead>Date</TableHead><TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={8} className="text-center py-8">Loading...</TableCell></TableRow>
                ) : filtered.length === 0 ? (
                  <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">No E-PINs found</TableCell></TableRow>
                ) : filtered.slice(0, 100).map(e => (
                  <TableRow key={e.id}>
                    <TableCell className="font-mono text-xs">{e.pin_code}</TableCell>
                    <TableCell className="capitalize">{e.package_type}</TableCell>
                    <TableCell>{e.package_pv ? `${e.package_pv} PV` : "—"}</TableCell>
                    <TableCell>₹{e.package_amount.toLocaleString()}</TableCell>
                    <TableCell className="text-xs">
                      {e.used_by_user && usedBy[e.used_by_user] ? (
                        <><span className="font-mono">{usedBy[e.used_by_user].code || "—"}</span>
                          {usedBy[e.used_by_user].name && <span className="block text-muted-foreground">{usedBy[e.used_by_user].name}</span>}</>
                      ) : "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={e.locked ? "destructive" : e.status === "used" ? "secondary" : "default"}>
                        {e.locked ? "Locked" : e.status === "transferred" ? "Available" : e.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs">{new Date(e.created_at).toLocaleDateString()}</TableCell>
                    <TableCell className="text-right">
                      {e.status === "transferred" && !e.locked && (
                        <Button size="sm" variant="outline" onClick={() => openAssign(e)}>
                          <UserPlus className="w-3 h-3 mr-1" /> Assign
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Assign Dialog */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Assign E-PIN to User</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">E-PIN</p>
              <p className="font-mono font-bold">{selectedEpin?.pin_code}</p>
              <p className="text-xs capitalize">{selectedEpin?.package_type} — ₹{selectedEpin?.package_amount.toLocaleString()}</p>
            </div>
            <div>
              <Label>User ID / Mobile Number</Label>
              <Input value={assignUserId} onChange={e => setAssignUserId(e.target.value)} placeholder="Enter user ID or mobile..." />
            </div>
            <Button className="w-full" onClick={handleAssign}>Assign E-PIN</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirm Dialog */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Assignment</AlertDialogTitle>
            <AlertDialogDescription>
              Assign E-PIN <strong>{selectedEpin?.pin_code}</strong> ({selectedEpin?.package_type}) to user <strong>{assignUserId}</strong>? This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmAssign} disabled={assigning}>{assigning ? "Assigning..." : "Confirm"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ServiceCenterLayout>
  );
};

export default ServiceCenterEpins;
