import AdminLayout from "@/components/admin/AdminLayout";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, Building2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

type ServiceCenter = {
  id: string;
  center_code: string;
  name: string;
  contact_number: string | null;
  address: string | null;
  email: string | null;
  status: string;
  created_at: string;
};

const AdminServiceCenters = () => {
  const [centers, setCenters] = useState<ServiceCenter[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editing, setEditing] = useState<ServiceCenter | null>(null);
  const [form, setForm] = useState({ name: "", contact_number: "", address: "", email: "", status: "active", login_email: "", login_password: "" });

  const fetchCenters = async () => {
    const { data } = await supabase.from("service_centers").select("*").order("created_at", { ascending: false });
    setCenters(data || []);
    setLoading(false);
  };

  useEffect(() => { fetchCenters(); }, []);

  const resetForm = () => {
    setForm({ name: "", contact_number: "", address: "", email: "", status: "active", login_email: "", login_password: "" });
    setEditing(null);
  };

  const handleSave = async () => {
    if (!form.name.trim()) { toast({ title: "Name is required", variant: "destructive" }); return; }

    if (editing) {
      const { error } = await supabase.from("service_centers").update({
        name: form.name, contact_number: form.contact_number, address: form.address, email: form.email, status: form.status,
      }).eq("id", editing.id);
      if (error) { toast({ title: "Error updating", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Service Center updated" });
    } else {
      let userId: string | undefined;
      // Create login account if email/password provided
      if (form.login_email && form.login_password) {
        const { data: authData, error: authErr } = await supabase.auth.signUp({
          email: form.login_email, password: form.login_password,
          options: { data: { full_name: form.name } },
        });
        if (authErr) { toast({ title: "Error creating login", description: authErr.message, variant: "destructive" }); return; }
        userId = authData.user?.id;
      }
      const { data: code } = await supabase.rpc("generate_center_code");
      const { error } = await supabase.from("service_centers").insert({
        center_code: code || `SC-${Date.now()}`,
        name: form.name, contact_number: form.contact_number, address: form.address, email: form.email, status: form.status,
        ...(userId ? { user_id: userId } : {}),
      });
      if (error) { toast({ title: "Error creating", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Service Center created", description: userId ? "Login account created" : undefined });
    }
    setDialogOpen(false);
    resetForm();
    fetchCenters();
  };

  const handleEdit = (c: ServiceCenter) => {
    setEditing(c);
    setForm({ name: c.name, contact_number: c.contact_number || "", address: c.address || "", email: c.email || "", status: c.status, login_email: "", login_password: "" });
    setDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    await supabase.from("service_centers").delete().eq("id", deleteId);
    toast({ title: "Service Center deleted" });
    setDeleteId(null);
    fetchCenters();
  };

  const active = centers.filter(c => c.status === "active").length;

  return (
    <AdminLayout>
      <div className="p-4 md:p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Service Centers</h1>
            <p className="text-sm text-muted-foreground">Manage service center network</p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) resetForm(); }}>
            <DialogTrigger asChild>
              <Button><Plus className="w-4 h-4 mr-2" /> Add Center</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editing ? "Edit" : "Add"} Service Center</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div><Label>Name *</Label><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>
                <div><Label>Contact Number</Label><Input value={form.contact_number} onChange={e => setForm(f => ({ ...f, contact_number: e.target.value }))} /></div>
                <div><Label>Email</Label><Input value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} /></div>
                <div><Label>Address</Label><Input value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} /></div>
                <div><Label>Status</Label>
                  <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {!editing && (
                  <>
                    <div className="border-t pt-4">
                      <p className="text-sm font-medium text-muted-foreground mb-3">Login Account (optional)</p>
                      <div className="space-y-3">
                        <div><Label>Login Email</Label><Input type="email" value={form.login_email} onChange={e => setForm(f => ({ ...f, login_email: e.target.value }))} placeholder="center@example.com" /></div>
                        <div><Label>Login Password</Label><Input type="password" value={form.login_password} onChange={e => setForm(f => ({ ...f, login_password: e.target.value }))} placeholder="Min 6 characters" /></div>
                      </div>
                    </div>
                  </>
                )}
                <Button className="w-full" onClick={handleSave}>{editing ? "Update" : "Create"} Service Center</Button>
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
                  <TableHead>Email</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8">Loading...</TableCell></TableRow>
                ) : centers.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8">
                    <Building2 className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                    <p className="text-muted-foreground">No service centers yet</p>
                  </TableCell></TableRow>
                ) : centers.map(c => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono text-xs">{c.center_code}</TableCell>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell>{c.contact_number || "—"}</TableCell>
                    <TableCell>{c.email || "—"}</TableCell>
                    <TableCell><Badge variant={c.status === "active" ? "default" : "secondary"}>{c.status}</Badge></TableCell>
                    <TableCell className="text-right space-x-1">
                      <Button size="icon" variant="ghost" onClick={() => handleEdit(c)}><Pencil className="w-4 h-4" /></Button>
                      <Button size="icon" variant="ghost" onClick={() => setDeleteId(c.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Service Center?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone. All associated E-PINs will be unlinked.</AlertDialogDescription>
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
