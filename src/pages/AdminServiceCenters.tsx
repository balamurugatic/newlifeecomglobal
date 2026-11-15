import AdminLayout from "@/components/admin/AdminLayout";
import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { Plus, KeyRound, Trash2, Building2, Copy, Eye, EyeOff, Pencil, Power } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

type Center = {
  id: string; center_code: string; name: string; login_user_id: string | null;
  contact_person: string | null; contact_number: string | null; email: string | null;
  address: string | null; district: string | null; state: string | null; pincode: string | null;
  status: string; created_at: string;
};
type FormState = {
  name: string; login_user_id: string; password: string; contact_person: string; mobile: string;
  email: string; address: string; district: string; state: string; pincode: string; status: string;
};
const empty: FormState = { name: "", login_user_id: "", password: "", contact_person: "", mobile: "", email: "", address: "", district: "", state: "Tamil Nadu", pincode: "", status: "active" };
const PAGE = 10;

const call = async (body: Record<string, unknown>) => {
  const { data, error } = await supabase.functions.invoke("service-center-admin", { body });
  if (data?.error) throw new Error(data.error);
  if (error) {
    let msg = error.message;
    try { msg = (await (error as any).context?.json?.())?.error || msg; } catch { /* ignore */ }
    throw new Error(msg);
  }
  return data;
};

const AdminServiceCenters = () => {
  const [centers, setCenters] = useState<Center[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [editing, setEditing] = useState<Center | "new" | null>(null);
  const [viewing, setViewing] = useState<Center | null>(null);
  const [form, setForm] = useState<FormState>(empty);
  const [busy, setBusy] = useState(false);
  const [creds, setCreds] = useState<{ title: string; login: string; code: string; password: string } | null>(null);
  const [showPw, setShowPw] = useState(false);
  const [confirmReset, setConfirmReset] = useState<Center | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Center | null>(null);
  const [q, setQ] = useState(""); const [statusF, setStatusF] = useState("all"); const [page, setPage] = useState(0);

  const fetchCenters = async () => {
    const { data, error } = await supabase.from("service_centers").select("*").is("deleted_at", null).order("created_at", { ascending: false });
    setLoadErr(error?.message ?? null);
    setCenters((data || []) as Center[]);
    setLoading(false);
  };
  useEffect(() => { fetchCenters(); }, []);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return centers.filter(c => (statusF === "all" || c.status === statusF) && (!t ||
      [c.name, c.center_code, c.login_user_id, c.contact_number, c.district, c.contact_person].some(v => (v || "").toLowerCase().includes(t))));
  }, [centers, q, statusF]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const rows = filtered.slice(page * PAGE, page * PAGE + PAGE);
  useEffect(() => { setPage(0); }, [q, statusF]);

  const openNew = () => { setForm(empty); setEditing("new"); };
  const openEdit = (c: Center) => {
    setForm({ name: c.name, login_user_id: c.login_user_id || "", password: "", contact_person: c.contact_person || "", mobile: c.contact_number || "",
      email: c.email || "", address: c.address || "", district: c.district || "", state: c.state || "", pincode: c.pincode || "", status: c.status });
    setEditing(c);
  };

  const save = async () => {
    if (!form.name.trim()) return toast({ title: "Service Center Name is required", variant: "destructive" });
    if (!/^[A-Za-z0-9._-]{4,30}$/.test(form.login_user_id.trim())) return toast({ title: "Login User ID must be 4-30 letters/numbers", variant: "destructive" });
    if (form.mobile && !/^[6-9]\d{9}$/.test(form.mobile.trim())) return toast({ title: "Enter a valid 10-digit mobile number", variant: "destructive" });
    if (form.pincode && !/^\d{6}$/.test(form.pincode.trim())) return toast({ title: "PIN Code must be 6 digits", variant: "destructive" });
    if (editing === "new" && form.password && form.password.length < 8) return toast({ title: "Password must be at least 8 characters", variant: "destructive" });
    setBusy(true);
    try {
      if (editing === "new") {
        const d = await call({ action: "create", ...form });
        setCreds({ title: "Service Center Created", login: d.center.login_user_id, code: d.center.center_code, password: d.password });
        toast({ title: "Service center created" });
      } else if (editing) {
        await call({ action: "update", center_id: editing.id, ...form });
        toast({ title: "Service center updated" });
      }
      setEditing(null); await fetchCenters();
    } catch (e: any) { toast({ title: "Save failed", description: e.message, variant: "destructive" }); }
    setBusy(false);
  };

  const doReset = async () => {
    const c = confirmReset; if (!c) return; setBusy(true);
    try {
      const d = await call({ action: "reset_password", center_id: c.id });
      setCreds({ title: "New Password Generated", login: c.login_user_id || c.center_code, code: c.center_code, password: d.password });
    } catch (e: any) { toast({ title: "Reset failed", description: e.message, variant: "destructive" }); }
    setBusy(false); setConfirmReset(null);
  };
  const toggle = async (c: Center) => {
    try {
      await call({ action: "set_status", center_id: c.id, status: c.status === "active" ? "inactive" : "active" });
      toast({ title: c.status === "active" ? "Deactivated" : "Activated" }); fetchCenters();
    } catch (e: any) { toast({ title: "Status change failed", description: e.message, variant: "destructive" }); }
  };
  const doDelete = async () => {
    const c = confirmDelete; if (!c) return; setBusy(true);
    try { await call({ action: "delete", center_id: c.id }); toast({ title: `${c.name} deleted` }); fetchCenters(); }
    catch (e: any) { toast({ title: "Delete failed", description: e.message, variant: "destructive" }); }
    setBusy(false); setConfirmDelete(null);
  };

  const copy = (txt: string) => { navigator.clipboard.writeText(txt); toast({ title: "Copied" }); };
  const active = centers.filter(c => c.status === "active").length;
  const F = (k: keyof FormState, label: string, props: Record<string, unknown> = {}) => (
    <div><Label>{label}</Label><Input value={form[k]} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} {...props} /></div>
  );

  return (
    <AdminLayout>
      <div className="p-4 md:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Service Center Management</h1>
            <p className="text-sm text-muted-foreground">Service centers are kept separate from normal users. They sign in at /service-center/login.</p>
          </div>
          <Button onClick={openNew}><Plus className="w-4 h-4 mr-2" /> Add Service Center</Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[["Total Service Centers", centers.length], ["Active", active], ["Inactive", centers.length - active]].map(([l, v]) => (
            <Card key={l as string}><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">{l}</CardTitle></CardHeader>
              <CardContent><p className="text-3xl font-bold">{v}</p></CardContent></Card>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <Input className="max-w-xs" placeholder="Search name, ID, mobile, district" value={q} onChange={e => setQ(e.target.value)} />
          <Select value={statusF} onValueChange={setStatusF}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">All status</SelectItem><SelectItem value="active">Active</SelectItem><SelectItem value="inactive">Inactive</SelectItem></SelectContent>
          </Select>
        </div>

        <Card><CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader><TableRow>
              <TableHead>S.No</TableHead><TableHead>Name</TableHead><TableHead>Center ID</TableHead><TableHead>Login User ID</TableHead>
              <TableHead>Password</TableHead><TableHead>Mobile</TableHead><TableHead>Location</TableHead><TableHead>Status</TableHead>
              <TableHead>Created</TableHead><TableHead className="text-right">Actions</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {loading ? <TableRow><TableCell colSpan={10} className="text-center py-8">Loading...</TableCell></TableRow>
              : loadErr ? <TableRow><TableCell colSpan={10} className="text-center py-8 text-destructive">{loadErr}</TableCell></TableRow>
              : rows.length === 0 ? <TableRow><TableCell colSpan={10} className="text-center py-8">
                  <Building2 className="w-8 h-8 mx-auto mb-2 text-muted-foreground" /><p className="text-muted-foreground">No service centers found</p></TableCell></TableRow>
              : rows.map((c, i) => (
                <TableRow key={c.id}>
                  <TableCell>{page * PAGE + i + 1}</TableCell>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell className="font-mono">{c.center_code}</TableCell>
                  <TableCell className="font-mono"><button onClick={() => copy(c.login_user_id || c.center_code)} className="inline-flex items-center gap-1 hover:text-primary" title="Copy Login ID">
                    {c.login_user_id || c.center_code} <Copy className="w-3 h-3" /></button></TableCell>
                  <TableCell><Button size="sm" variant="outline" onClick={() => setConfirmReset(c)}><KeyRound className="w-3 h-3 mr-1" />Reset</Button></TableCell>
                  <TableCell>{c.contact_number || "—"}</TableCell>
                  <TableCell>{[c.district, c.state].filter(Boolean).join(", ") || "—"}</TableCell>
                  <TableCell><Badge variant={c.status === "active" ? "default" : "secondary"}>{c.status}</Badge></TableCell>
                  <TableCell className="whitespace-nowrap">{new Date(c.created_at).toLocaleDateString("en-IN")}</TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <Button size="icon" variant="ghost" title="View" onClick={() => setViewing(c)}><Eye className="w-4 h-4" /></Button>
                    <Button size="icon" variant="ghost" title="Edit" onClick={() => openEdit(c)}><Pencil className="w-4 h-4" /></Button>
                    <Button size="icon" variant="ghost" title={c.status === "active" ? "Deactivate" : "Activate"} onClick={() => toggle(c)}><Power className="w-4 h-4" /></Button>
                    <Button size="icon" variant="ghost" title="Delete" onClick={() => setConfirmDelete(c)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent></Card>
        <div className="flex items-center justify-end gap-2 text-sm">
          <span className="text-muted-foreground">Page {page + 1} of {pages}</span>
          <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</Button>
          <Button size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => setPage(p => p + 1)}>Next</Button>
        </div>
      </div>

      <Dialog open={!!editing} onOpenChange={o => !o && setEditing(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing === "new" ? "New Service Center" : `Edit ${typeof editing === "object" && editing ? editing.center_code : ""}`}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {F("name", "Service Center Name *")}
            {F("login_user_id", "Login User ID *", { placeholder: "e.g. trichy01" })}
            {editing === "new" && F("password", "Password (blank = auto-generate)", { placeholder: "Min 8 characters" })}
            {F("contact_person", "Contact Person")}
            {F("mobile", "Mobile Number", { inputMode: "numeric", maxLength: 10 })}
            {F("email", "Email Address", { type: "email" })}
            <div className="sm:col-span-2">{F("address", "Address")}</div>
            {F("district", "District")}
            {F("state", "State")}
            {F("pincode", "PIN Code", { inputMode: "numeric", maxLength: 6 })}
            <div><Label>Status</Label>
              <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="active">Active</SelectItem><SelectItem value="inactive">Inactive</SelectItem></SelectContent>
              </Select></div>
          </div>
          {editing === "new" && <p className="text-xs text-muted-foreground">Service Center ID (SC-xxxx) is generated automatically.</p>}
          <DialogFooter><Button onClick={save} disabled={busy}>{busy ? "Saving..." : editing === "new" ? "Create" : "Update"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewing} onOpenChange={o => !o && setViewing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{viewing?.name}</DialogTitle></DialogHeader>
          {viewing && <dl className="grid grid-cols-2 gap-2 text-sm">
            {([["Center ID", viewing.center_code], ["Login User ID", viewing.login_user_id], ["Contact Person", viewing.contact_person], ["Mobile", viewing.contact_number],
              ["Email", viewing.email], ["Address", viewing.address], ["District", viewing.district], ["State", viewing.state], ["PIN Code", viewing.pincode],
              ["Status", viewing.status], ["Created", new Date(viewing.created_at).toLocaleString("en-IN")]] as [string, string | null][]).map(([k, v]) => (
              <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="font-medium break-words">{v || "—"}</dd></div>))}
          </dl>}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirmReset} onOpenChange={o => !o && setConfirmReset(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Generate a new password?</AlertDialogTitle>
            <AlertDialogDescription>The current password for {confirmReset?.name} will stop working immediately.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={doReset} disabled={busy}>Generate</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!confirmDelete} onOpenChange={o => !o && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete {confirmDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>Its login will be blocked permanently. Wallet, E-PIN and sales history are kept for records.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={doDelete} disabled={busy}>Delete</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!creds} onOpenChange={o => { if (!o) { setCreds(null); setShowPw(false); } }}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>{creds?.title}</AlertDialogTitle>
            <AlertDialogDescription>This password is shown only once. Copy it and share it with the center owner.</AlertDialogDescription></AlertDialogHeader>
          {creds && <div className="bg-muted p-3 rounded space-y-2 font-mono text-sm">
            <div className="flex items-center justify-between"><span>Center ID: <strong>{creds.code}</strong></span></div>
            <div className="flex items-center justify-between"><span>Login ID: <strong>{creds.login}</strong></span>
              <Button size="icon" variant="ghost" onClick={() => copy(creds.login)}><Copy className="w-3 h-3" /></Button></div>
            <div className="flex items-center justify-between"><span>Password: <strong>{showPw ? creds.password : "••••••••••"}</strong></span>
              <span><Button size="icon" variant="ghost" onClick={() => setShowPw(s => !s)}>{showPw ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}</Button>
              <Button size="icon" variant="ghost" onClick={() => copy(creds.password)}><Copy className="w-3 h-3" /></Button></span></div>
          </div>}
          <AlertDialogFooter><AlertDialogAction>Done</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
};
export default AdminServiceCenters;
