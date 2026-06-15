import AdminLayout from "@/components/admin/AdminLayout";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { Plus, Lock, Unlock, KeyRound, Filter } from "lucide-react";

type PackageOpt = { label: string; value: string; amount: number };
const CUSTOM_OPT: PackageOpt = { label: "Custom (set your own)", value: "custom", amount: 0 };

type Epin = {
  id: string;
  pin_code: string;
  package_type: string;
  package_amount: number;
  status: string;
  locked: boolean;
  assigned_to_center: string | null;
  created_at: string;
  batch_id: string | null;
};

const AdminEpins = () => {
  const { user } = useAuth();
  const [epins, setEpins] = useState<Epin[]>([]);
  const [loading, setLoading] = useState(true);
  const [genOpen, setGenOpen] = useState(false);
  const [packages, setPackages] = useState<PackageOpt[]>([]);
  const [genPkg, setGenPkg] = useState("");
  const [genCount, setGenCount] = useState("10");
  const [customAmount, setCustomAmount] = useState("");
  const [generating, setGenerating] = useState(false);
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterPkg, setFilterPkg] = useState("all");
  const [search, setSearch] = useState("");

  const fetchEpins = async () => {
    let q = supabase.from("epins").select("*").order("created_at", { ascending: false }).limit(500);
    if (filterStatus !== "all") q = q.eq("status", filterStatus);
    if (filterPkg !== "all") q = q.eq("package_type", filterPkg);
    const { data } = await q;
    setEpins(data || []);
    setLoading(false);
  };

  useEffect(() => { fetchEpins(); }, [filterStatus, filterPkg]);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("mlm_packages")
        .select("id,name,amount,active")
        .eq("active", true)
        .order("sort_order", { ascending: true });
      const opts: PackageOpt[] = (data || []).map((p: any) => ({
        label: `${p.name} – ₹${Number(p.amount).toLocaleString()}`,
        value: p.name,
        amount: Number(p.amount),
      }));
      const all = [...opts, CUSTOM_OPT];
      setPackages(all);
      if (!genPkg && all.length > 0) setGenPkg(all[0].value);
    })();
  }, []);

  const generatePins = async () => {
    const count = parseInt(genCount);
    if (isNaN(count) || count < 1 || count > 500) { toast({ title: "Enter 1-500", variant: "destructive" }); return; }
    const pkg = packages.find(p => p.value === genPkg);
    if (!pkg) { toast({ title: "Select a package", variant: "destructive" }); return; }
    let amount = pkg.amount;
    if (pkg.value === "custom") {
      amount = parseFloat(customAmount);
      if (isNaN(amount) || amount <= 0) { toast({ title: "Enter a valid custom amount", variant: "destructive" }); return; }
    }
    setGenerating(true);
    const batchId = `BATCH-${Date.now()}`;
    const pins = Array.from({ length: count }, () => ({
      pin_code: `EP-${Math.random().toString(36).substring(2, 8).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
      package_type: pkg.value,
      package_amount: amount,
      batch_id: batchId,
      generated_by: user?.id,
    }));

    const { error } = await supabase.from("epins").insert(pins);
    if (error) { toast({ title: "Error generating", description: error.message, variant: "destructive" }); }
    else {
      await supabase.from("epin_transaction_log").insert({
        action: "generated", from_entity: "Admin", to_entity: "System",
        performed_by: user?.id, notes: `Generated ${count} ${pkg.label} E-PIN(s) @ ₹${amount}`,
      });
      toast({ title: `${count} E-PINs generated`, description: `${pkg.label} @ ₹${amount}` });
    }
    setGenerating(false);
    setGenOpen(false);
    fetchEpins();
  };

  const toggleLock = async (epin: Epin) => {
    await supabase.from("epins").update({ locked: !epin.locked }).eq("id", epin.id);
    await supabase.from("epin_transaction_log").insert({
      epin_id: epin.id, action: epin.locked ? "unlocked" : "locked",
      performed_by: user?.id, notes: `E-PIN ${epin.pin_code} ${epin.locked ? "unlocked" : "locked"}`,
    });
    toast({ title: `E-PIN ${epin.locked ? "Unlocked" : "Locked"}` });
    fetchEpins();
  };

  const filtered = epins.filter(e => !search || e.pin_code.toLowerCase().includes(search.toLowerCase()));

  const available = epins.filter(e => e.status === "available" && !e.locked).length;
  const used = epins.filter(e => e.status === "used").length;
  const transferred = epins.filter(e => e.status === "transferred").length;
  const locked = epins.filter(e => e.locked).length;

  const statusColor = (s: string, l: boolean) => {
    if (l) return "destructive" as const;
    if (s === "available") return "default" as const;
    if (s === "used") return "secondary" as const;
    return "outline" as const;
  };

  return (
    <AdminLayout>
      <div className="p-4 md:p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">E-PIN Management</h1>
            <p className="text-sm text-muted-foreground">Generate and manage E-PINs</p>
          </div>
          <Dialog open={genOpen} onOpenChange={setGenOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="w-4 h-4 mr-2" /> Generate E-PINs</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Generate E-PINs</DialogTitle></DialogHeader>
              <div className="space-y-4">
              <div><Label>Package Type</Label>
                  <Select value={genPkg} onValueChange={setGenPkg}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{packages.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                {genPkg === "custom" && (
                  <div><Label>Custom Amount (₹) *</Label>
                    <Input type="number" min={1} value={customAmount} onChange={e => setCustomAmount(e.target.value)} placeholder="e.g. 1500" /></div>
                )}
                <div><Label>Quantity (1-500)</Label><Input type="number" value={genCount} onChange={e => setGenCount(e.target.value)} min={1} max={500} /></div>
                <Button className="w-full" onClick={generatePins} disabled={generating}>{generating ? "Generating..." : "Generate E-PINs"}</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Available</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold text-primary">{available}</p></CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Used</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold">{used}</p></CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Transferred</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold">{transferred}</p></CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Locked</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold text-destructive">{locked}</p></CardContent></Card>
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap gap-3 items-center">
              <Filter className="w-4 h-4 text-muted-foreground" />
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-40"><SelectValue placeholder="Status" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="available">Available</SelectItem>
                  <SelectItem value="used">Used</SelectItem>
                  <SelectItem value="transferred">Transferred</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterPkg} onValueChange={setFilterPkg}>
                <SelectTrigger className="w-40"><SelectValue placeholder="Package" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Packages</SelectItem>
                  {packages.filter(p => p.value !== "custom").map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
                </SelectContent>
              </Select>
              <Input placeholder="Search PIN..." value={search} onChange={e => setSearch(e.target.value)} className="w-48" />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>PIN Code</TableHead><TableHead>Package</TableHead><TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead><TableHead>Date</TableHead><TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8">Loading...</TableCell></TableRow>
                ) : filtered.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8">
                    <KeyRound className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                    <p className="text-muted-foreground">No E-PINs found</p>
                  </TableCell></TableRow>
                ) : filtered.slice(0, 100).map(e => (
                  <TableRow key={e.id}>
                    <TableCell className="font-mono text-xs">{e.pin_code}</TableCell>
                    <TableCell className="capitalize">{e.package_type}</TableCell>
                    <TableCell>₹{e.package_amount.toLocaleString()}</TableCell>
                    <TableCell>
                      <Badge variant={statusColor(e.status, e.locked)}>{e.locked ? "Locked" : e.status}</Badge>
                    </TableCell>
                    <TableCell className="text-xs">{new Date(e.created_at).toLocaleDateString()}</TableCell>
                    <TableCell className="text-right">
                      <Button size="icon" variant="ghost" onClick={() => toggleLock(e)} title={e.locked ? "Unlock" : "Lock"}>
                        {e.locked ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {filtered.length > 100 && <p className="text-center text-sm text-muted-foreground py-3">Showing first 100 of {filtered.length} results</p>}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
};

export default AdminEpins;
