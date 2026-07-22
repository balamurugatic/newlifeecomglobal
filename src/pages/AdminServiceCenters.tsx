import AdminLayout from "@/components/admin/AdminLayout";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { Plus, KeyRound, Trash2, Building2, Copy } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

type ServiceCenter = {
  id: string; center_code: string; name: string;
  contact_number: string | null; address: string | null;
  login_email: string | null; status: string; created_at: string;
};

const AdminServiceCenters = () => {
  const [centers, setCenters] = useState<ServiceCenter[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState<ServiceCenter | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", password: "", contact_number: "", address: "" });
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [createdInfo, setCreatedInfo] = useState<{ code: string; password: string } | null>(null);

  const fetchCenters = async () => {
    const { data } = await supabase.from("service_centers").select("*").order("created_at", { ascending: false });
    setCenters((data || []) as ServiceCenter[]);
    setLoading(false);
  };
  useEffect(() => { fetchCenters(); }, []);

  const handleCreate = async () => {
    if (!form.name.trim()) return toast({ title: "Name required", variant: "destructive" });
    if (form.password.length < 6) return toast({ title: "Password min 6 chars", variant: "destructive" });
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("service-center-admin", {
      body: { action: "create", ...form },
    });
    setBusy(false);
    if (error || data?.error) {
      return toast({ title: "Create failed", description: data?.error || error?.message, variant: "destructive" });
    }
    setCreatedInfo({ code: data.center.center_code, password: form.password });
    setForm({ name: "", password: "", contact_number: "", address: "" });
    setCreateOpen(false);
    fetchCenters();
  };

  const handleResetPassword = async () => {
    if (!resetOpen) return;
    if (newPassword.length < 6) return toast({ title: "Password min 6 chars", variant: "destructive" });
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("service-center-admin", {
      body: { action: "set_password", center_id: resetOpen.id, password: newPassword },
    });
    setBusy(false);
    if (error || data?.error) return toast({ title: "Reset failed", description: data?.error || error?.message, variant: "destructive" });
    setCreatedInfo({ code: resetOpen.center_code, password: newPassword });
    setResetOpen(null); setNewPassword("");
  };

  const generatePassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    let pw = "";
    const buf = new Uint8Array(10);
    crypto.getRandomValues(buf);
    for (let i = 0; i < buf.length; i++) pw += chars[buf[i] % chars.length];
    setNewPassword(pw + "@9");
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    await supabase.from("service_centers").delete().eq("id", deleteId);
    toast({ title: "Service Center deleted" });
    setDeleteId(null);
    fetchCenters();
  };

  const copy = (txt: string) => { navigator.clipboard.writeText(txt); toast({ title: "Copied" }); };
  const active = centers.filter(c => c.status === "active").length;

  return (
    <AdminLayout>
      <div className="p-4 md:p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Service Centers</h1>
            <p className="text-sm text-muted-foreground">Create a service center login (code + password) — no email needed</p>
          </div>
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="w-4 h-4 mr-2" /> Add Center</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>New Service Center</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div><Label>Owner / Center Name *</Label>
                  <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Ravi Kumar / Trichy Center" /></div>
                <div><Label>Login Password *</Label>
                  <Input type="text" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} placeholder="Min 6 characters" /></div>
                <div><Label>Contact Number (optional)</Label>
                  <Input value={form.contact_number} onChange={e => setForm(f => ({ ...f, contact_number: e.target.value }))} /></div>
                <div><Label>Address (optional)</Label>
                  <Input value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} /></div>
                <p className="text-xs text-muted-foreground">Center Code (SC-xxxx) is auto-generated. Share Code + Password with the owner — they log in at <code>/service-center/login</code>.</p>
                <Button className="w-full" onClick={handleCreate} disabled={busy}>{busy ? "Creating..." : "Create Service Center"}</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Total Centers</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold">{centers.length}</p></CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Active</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold text-primary">{active}</p></CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Inactive</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold text-muted-foreground">{centers.length - active}</p></CardContent></Card>
        </div>

        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead><TableHead>Name</TableHead><TableHead>Contact</TableHead>
                  <TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8">Loading...</TableCell></TableRow>
                ) : centers.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8">
                    <Building2 className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                    <p className="text-muted-foreground">No service centers yet</p>
                  </TableCell></TableRow>
                ) : centers.map(c => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono">
                      <button onClick={() => copy(c.center_code)} className="flex items-center gap-1 hover:text-primary">
                        {c.center_code} <Copy className="w-3 h-3" />
                      </button>
                    </TableCell>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell>{c.contact_number || "—"}</TableCell>
                    <TableCell><Badge variant={c.status === "active" ? "default" : "secondary"}>{c.status}</Badge></TableCell>
                    <TableCell className="text-right space-x-1">
                      <Button size="sm" variant="outline" onClick={() => setResetOpen(c)}><KeyRound className="w-3 h-3 mr-1" />Reset Password</Button>
                      <Button size="icon" variant="ghost" onClick={() => setDeleteId(c.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Created credentials popup */}
      <AlertDialog open={!!createdInfo} onOpenChange={() => setCreatedInfo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Service Center Created ✅</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-foreground">
                <p>Share these credentials with the owner:</p>
                <div className="bg-muted p-3 rounded space-y-2 font-mono text-sm">
                  <div className="flex items-center justify-between"><span>Code: <strong>{createdInfo?.code}</strong></span>
                    <Button size="icon" variant="ghost" onClick={() => copy(createdInfo!.code)}><Copy className="w-3 h-3" /></Button></div>
                  <div className="flex items-center justify-between"><span>Password: <strong>{createdInfo?.password}</strong></span>
                    <Button size="icon" variant="ghost" onClick={() => copy(createdInfo!.password)}><Copy className="w-3 h-3" /></Button></div>
                </div>
                <p className="text-xs text-muted-foreground">Login URL: <code>/service-center/login</code></p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter><AlertDialogAction>Done</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reset password dialog */}
      <Dialog open={!!resetOpen} onOpenChange={() => { setResetOpen(null); setNewPassword(""); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Reset Password — {resetOpen?.center_code}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>New Password</Label>
              <Input type="text" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="Min 6 characters" /></div>
            <Button type="button" variant="outline" className="w-full" onClick={generatePassword}>Generate Strong Password</Button>
            <p className="text-xs text-muted-foreground">Once saved, the new password will be shown so you can share it. Passwords are stored hashed and cannot be viewed later.</p>
            <Button className="w-full" onClick={handleResetPassword} disabled={busy}>{busy ? "Updating..." : "Update & Reveal Password"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Service Center?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone. The login account will remain but be unlinked.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
};

export default AdminServiceCenters;
