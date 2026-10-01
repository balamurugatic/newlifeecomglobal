import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { ShieldCheck, Upload, Download, Plus } from "lucide-react";
import { DOC_FOLDERS, DOC_STATUS, GRIEVANCE_CATEGORIES, GRIEVANCE_STATUS } from "@/lib/legal";

const T = (t: string) => supabase.from(t as any) as any;

/* ---------------- Officers ---------------- */
const emptyOfficer = { officer_type: "nodal", name: "", designation: "", email: "", mobile: "", address: "", appointment_date: "", effective_date: "", status: "inactive" };

const Officers = () => {
  const { toast } = useToast();
  const [rows, setRows] = useState<any[]>([]);
  const [form, setForm] = useState<any | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const load = async () => { const { data } = await T("compliance_officers").select("*").order("created_at", { ascending: false }); setRows(data || []); };
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!form.name?.trim()) return toast({ title: "Name required", variant: "destructive" });
    const payload: any = { ...form };
    ["appointment_date", "effective_date"].forEach((k) => { if (!payload[k]) payload[k] = null; });
    if (file) {
      const path = `officers/${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
      const { error } = await supabase.storage.from("compliance-docs").upload(path, file);
      if (error) return toast({ title: "Upload failed", description: error.message, variant: "destructive" });
      payload.appointment_letter_path = path;
    }
    // Only one active officer per type: deactivate others (history kept)
    if (payload.status === "active") await T("compliance_officers").update({ status: "inactive" }).eq("officer_type", payload.officer_type).eq("status", "active").neq("id", payload.id || "00000000-0000-0000-0000-000000000000");
    const { error } = payload.id ? await T("compliance_officers").update(payload).eq("id", payload.id) : await T("compliance_officers").insert(payload);
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    toast({ title: "Officer saved" }); setForm(null); setFile(null); load();
  };
  const openLetter = async (p: string) => {
    const { data } = await supabase.storage.from("compliance-docs").createSignedUrl(p, 600);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
  };

  return (
    <div className="space-y-3">
      <Button size="sm" onClick={() => setForm({ ...emptyOfficer })}><Plus className="w-4 h-4 mr-1" /> Add officer</Button>
      {rows.length === 0 && <p className="text-sm text-muted-foreground py-6 text-center">No officers added yet.</p>}
      {rows.map((o) => (
        <Card key={o.id}><CardContent className="p-4 flex items-center justify-between flex-wrap gap-2">
          <div>
            <p className="font-semibold text-sm">{o.name} <span className="text-muted-foreground font-normal">· {o.designation || "—"}</span></p>
            <p className="text-xs text-muted-foreground">{o.officer_type === "nodal" ? "Nodal Officer" : "Grievance Officer"} · {o.email || "—"} · {o.mobile || "—"} · Effective {o.effective_date || "—"}</p>
          </div>
          <div className="flex gap-2 items-center">
            <Badge variant={o.status === "active" ? "default" : "outline"}>{o.status === "active" ? "Active" : "Inactive"}</Badge>
            {o.appointment_letter_path && <Button size="sm" variant="ghost" onClick={() => openLetter(o.appointment_letter_path)}><Download className="w-3 h-3" /></Button>}
            <Button size="sm" variant="outline" onClick={() => setForm({ ...o, appointment_date: o.appointment_date || "", effective_date: o.effective_date || "" })}>Edit</Button>
          </div>
        </CardContent></Card>
      ))}
      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{form?.id ? "Edit officer" : "Add officer"}</DialogTitle></DialogHeader>
          {form && <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2"><Label>Type</Label>
              <Select value={form.officer_type} onValueChange={(v) => setForm({ ...form, officer_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="nodal">Nodal Officer</SelectItem><SelectItem value="grievance">Grievance Redressal Officer</SelectItem></SelectContent>
              </Select></div>
            {[["name", "Name"], ["designation", "Designation"], ["email", "Email"], ["mobile", "Mobile"]].map(([k, l]) => (
              <div key={k}><Label>{l}</Label><Input value={form[k] || ""} maxLength={150} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></div>
            ))}
            <div className="col-span-2"><Label>Address</Label><Textarea rows={2} value={form.address || ""} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
            <div><Label>Appointment date</Label><Input type="date" value={form.appointment_date} onChange={(e) => setForm({ ...form, appointment_date: e.target.value })} /></div>
            <div><Label>Effective date</Label><Input type="date" value={form.effective_date} onChange={(e) => setForm({ ...form, effective_date: e.target.value })} /></div>
            <div><Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="active">Active (shown on website)</SelectItem><SelectItem value="inactive">Inactive</SelectItem></SelectContent>
              </Select></div>
            <div><Label>Appointment letter</Label><Input type="file" accept=".pdf,image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} /></div>
            <Button className="col-span-2" onClick={save}>Save</Button>
          </div>}
        </DialogContent>
      </Dialog>
    </div>
  );
};

/* ---------------- Documents ---------------- */
const Documents = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [rows, setRows] = useState<any[]>([]);
  const [folder, setFolder] = useState("all");
  const [up, setUp] = useState<any | null>(null);
  const load = async () => { const { data } = await T("compliance_documents").select("*").order("created_at", { ascending: false }); setRows(data || []); };
  useEffect(() => { load(); }, []);

  const upload = async () => {
    if (!up.file || !up.title?.trim()) return toast({ title: "Title and file required", variant: "destructive" });
    const path = `${up.folder}/${Date.now()}-${up.file.name.replace(/[^\w.-]/g, "_")}`;
    const { error: e1 } = await supabase.storage.from("compliance-docs").upload(path, up.file);
    if (e1) return toast({ title: "Upload failed", description: e1.message, variant: "destructive" });
    const prev = rows.filter((r) => r.folder === up.folder && r.title === up.title.trim());
    const version = prev.length ? Math.max(...prev.map((r) => r.version)) + 1 : 1;
    const { error } = await T("compliance_documents").insert({
      folder: up.folder, title: up.title.trim(), file_path: path, file_name: up.file.name, version,
      expiry_date: up.expiry_date || null, notes: up.notes || null, uploaded_by: user?.id,
    });
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    toast({ title: `Uploaded as v${version} (Draft)` }); setUp(null); load();
  };
  const setStatus = async (r: any, status: string) => {
    const patch: any = { status };
    if (status === "approved") { patch.approved_by = user?.id; patch.approved_at = new Date().toISOString(); }
    const { error } = await T("compliance_documents").update(patch).eq("id", r.id);
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    load();
  };
  const open = async (p: string) => {
    const { data } = await supabase.storage.from("compliance-docs").createSignedUrl(p, 600);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
  };
  const today = new Date(); const soon = new Date(Date.now() + 30 * 864e5);
  const list = rows.filter((r) => folder === "all" || r.folder === folder);
  const expiring = rows.filter((r) => r.expiry_date && r.status !== "archived" && new Date(r.expiry_date) <= soon);

  return (
    <div className="space-y-3">
      {expiring.length > 0 && <Card className="border-destructive/40"><CardContent className="p-3 text-sm">
        <b>Renewal reminder:</b> {expiring.map((r) => `${r.title} (${new Date(r.expiry_date) < today ? "expired" : "expires"} ${r.expiry_date})`).join(", ")}
      </CardContent></Card>}
      <div className="flex gap-2 flex-wrap">
        <Select value={folder} onValueChange={setFolder}>
          <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All folders</SelectItem>{DOC_FOLDERS.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
        </Select>
        <Button size="sm" onClick={() => setUp({ folder: folder === "all" ? "Company" : folder, title: "", file: null })}><Upload className="w-4 h-4 mr-1" /> Upload document</Button>
      </div>
      {list.length === 0 && <p className="text-sm text-muted-foreground py-6 text-center">No documents in this folder.</p>}
      {list.map((r) => (
        <Card key={r.id}><CardContent className="p-3 flex items-center justify-between flex-wrap gap-2">
          <div>
            <p className="font-semibold text-sm">{r.title} <span className="text-muted-foreground font-normal">v{r.version}</span></p>
            <p className="text-xs text-muted-foreground">{r.folder} · {r.file_name} · Uploaded {new Date(r.created_at).toLocaleDateString()} {r.expiry_date && `· Expires ${r.expiry_date}`}</p>
          </div>
          <div className="flex gap-2 items-center flex-wrap">
            <Badge variant={r.status === "approved" ? "default" : "outline"}>{DOC_STATUS[r.status]}</Badge>
            <Button size="sm" variant="ghost" onClick={() => open(r.file_path)}><Download className="w-3 h-3" /></Button>
            {r.status === "draft" && <Button size="sm" variant="outline" onClick={() => setStatus(r, "pending_legal_review")}>Send for review</Button>}
            {r.status === "pending_legal_review" && <Button size="sm" onClick={() => setStatus(r, "approved")}>Approve</Button>}
            {r.status !== "archived" && <Button size="sm" variant="ghost" onClick={() => setStatus(r, "archived")}>Archive</Button>}
          </div>
        </CardContent></Card>
      ))}
      <Dialog open={!!up} onOpenChange={(o) => !o && setUp(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Upload document</DialogTitle></DialogHeader>
          {up && <div className="space-y-3">
            <div><Label>Folder</Label>
              <Select value={up.folder} onValueChange={(v) => setUp({ ...up, folder: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{DOC_FOLDERS.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
              </Select></div>
            <div><Label>Title (same title = new version)</Label><Input value={up.title} maxLength={150} onChange={(e) => setUp({ ...up, title: e.target.value })} /></div>
            <div><Label>Expiry date (optional)</Label><Input type="date" onChange={(e) => setUp({ ...up, expiry_date: e.target.value })} /></div>
            <div><Label>Notes</Label><Input maxLength={300} onChange={(e) => setUp({ ...up, notes: e.target.value })} /></div>
            <div><Label>File</Label><Input type="file" onChange={(e) => setUp({ ...up, file: e.target.files?.[0] || null })} /></div>
            <Button className="w-full" onClick={upload}>Upload</Button>
          </div>}
        </DialogContent>
      </Dialog>
    </div>
  );
};

/* ---------------- Grievances ---------------- */
const Grievances = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [rows, setRows] = useState<any[]>([]);
  const [officers, setOfficers] = useState<any[]>([]);
  const [status, setStatus] = useState("open");
  const [sel, setSel] = useState<any | null>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [remarks, setRemarks] = useState("");
  const load = async () => {
    const { data } = await T("grievance_tickets").select("*").order("created_at", { ascending: false });
    setRows(data || []);
    const { data: o } = await T("compliance_officers").select("id,name,officer_type").eq("officer_type", "grievance");
    setOfficers(o || []);
  };
  useEffect(() => { load(); }, []);
  const open = async (t: any) => {
    setSel(t); setRemarks(t.resolution_remarks || "");
    const { data } = await T("grievance_ticket_events").select("*").eq("ticket_id", t.id).order("created_at");
    setEvents(data || []);
  };
  const update = async (patch: any, action: string) => {
    if (patch.status === "rejected" && !remarks.trim()) return toast({ title: "Reason required", variant: "destructive" });
    const now = new Date().toISOString();
    const full: any = { ...patch, resolution_remarks: remarks || null };
    if (!sel.response_at) full.response_at = now;
    if (["resolved", "rejected", "closed"].includes(patch.status)) full.resolved_at = sel.resolved_at || now;
    const { error } = await T("grievance_tickets").update(full).eq("id", sel.id);
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    await T("grievance_ticket_events").insert({ ticket_id: sel.id, actor_id: user?.id, action, from_status: sel.status, to_status: patch.status || sel.status, remarks: remarks || null });
    toast({ title: "Ticket updated" });
    const updated = { ...sel, ...full }; await load(); open(updated);
  };
  const list = rows.filter((r) => status === "all" || r.status === status);

  return (
    <div className="space-y-3">
      <Select value={status} onValueChange={setStatus}>
        <SelectTrigger className="w-64"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="all">All</SelectItem>{Object.entries(GRIEVANCE_STATUS).map(([k, v]) => <SelectItem key={k} value={k}>{v} ({rows.filter((r) => r.status === k).length})</SelectItem>)}</SelectContent>
      </Select>
      {list.length === 0 && <p className="text-sm text-muted-foreground py-6 text-center">No tickets.</p>}
      {list.map((t) => (
        <Card key={t.id}><CardContent className="p-3 flex items-center justify-between flex-wrap gap-2">
          <div>
            <p className="font-semibold text-sm">{t.ticket_no} · {GRIEVANCE_CATEGORIES[t.category]}</p>
            <p className="text-xs text-muted-foreground">{t.name} · {t.mobile} {t.member_code && `· ${t.member_code}`} · {new Date(t.created_at).toLocaleString()}</p>
          </div>
          <div className="flex gap-2 items-center">
            <Badge variant="outline">{t.priority}</Badge>
            <Badge>{GRIEVANCE_STATUS[t.status]}</Badge>
            <Button size="sm" variant="outline" onClick={() => open(t)}>Open</Button>
          </div>
        </CardContent></Card>
      ))}
      <Dialog open={!!sel} onOpenChange={(o) => !o && setSel(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{sel?.ticket_no} — {sel && GRIEVANCE_STATUS[sel.status]}</DialogTitle></DialogHeader>
          {sel && <div className="space-y-3 text-sm">
            <p className="text-xs text-muted-foreground">{sel.name} · {sel.mobile} · {sel.email || "—"} · {GRIEVANCE_CATEGORIES[sel.category]}</p>
            <p className="whitespace-pre-wrap border rounded-md p-3 bg-muted/40">{sel.description}</p>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Priority</Label>
                <Select value={sel.priority} onValueChange={(v) => update({ priority: v }, "priority_changed")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{["low", "normal", "high", "urgent"].map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                </Select></div>
              <div><Label>Assigned officer</Label>
                <Select value={sel.assigned_officer_id || ""} onValueChange={(v) => update({ assigned_officer_id: v }, "assigned")}>
                  <SelectTrigger><SelectValue placeholder="Assign..." /></SelectTrigger>
                  <SelectContent>{officers.map((o) => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}</SelectContent>
                </Select></div>
            </div>
            <div><Label>Remarks / resolution</Label><Textarea rows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)} /></div>
            <div className="flex flex-wrap gap-2">
              {Object.entries(GRIEVANCE_STATUS).filter(([k]) => k !== sel.status && k !== "open").map(([k, v]) => (
                <Button key={k} size="sm" variant={k === "resolved" ? "default" : "outline"} onClick={() => update({ status: k }, "status_changed")}>{v}</Button>
              ))}
            </div>
            <div className="border-t pt-3">
              <p className="font-semibold text-xs mb-2">Audit trail</p>
              {events.map((e) => (
                <p key={e.id} className="text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString()} · {e.action}{e.to_status && ` → ${GRIEVANCE_STATUS[e.to_status] || e.to_status}`}{e.remarks && ` · ${e.remarks}`}</p>
              ))}
            </div>
          </div>}
        </DialogContent>
      </Dialog>
    </div>
  );
};

/* ---------------- Seller Agreements ---------------- */
const SellerAgreements = () => {
  const { toast } = useToast();
  const [rows, setRows] = useState<any[]>([]);
  const [acc, setAcc] = useState<any[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [kyc, setKyc] = useState<Record<string, string>>({});
  const load = async () => {
    const [{ data: o }, { data: a }] = await Promise.all([
      T("direct_seller_onboarding").select("*").order("final_submitted_at", { ascending: false }),
      T("legal_acceptances").select("*").order("accepted_at", { ascending: false }),
    ]);
    setRows(o || []); setAcc(a || []);
    const ids = Array.from(new Set([...(o || []), ...(a || [])].map((r: any) => r.user_id)));
    if (ids.length) {
      const [{ data: p }, { data: k }] = await Promise.all([
        supabase.from("profiles").select("user_id,full_name").in("user_id", ids),
        supabase.from("user_kyc").select("user_id,status").in("user_id", ids),
      ]);
      setNames(Object.fromEntries((p || []).map((x: any) => [x.user_id, x.full_name])));
      setKyc(Object.fromEntries((k || []).map((x: any) => [x.user_id, x.status])));
    }
  };
  useEffect(() => { load(); }, []);
  const approve = async (uid: string, ok: boolean) => {
    const { error } = await supabase.rpc("admin_approve_direct_seller" as any, { p_user_id: uid, p_approve: ok });
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    toast({ title: ok ? "Seller approved" : "Approval withdrawn" }); load();
  };
  return (
    <div className="space-y-4">
      {rows.length === 0 && <p className="text-sm text-muted-foreground py-6 text-center">No submissions yet.</p>}
      {rows.map((r) => (
        <Card key={r.user_id}><CardContent className="p-3 flex items-center justify-between flex-wrap gap-2">
          <div>
            <p className="font-semibold text-sm">{names[r.user_id] || r.user_id}</p>
            <p className="text-xs text-muted-foreground">KYC: {kyc[r.user_id] || "not_submitted"} · Submitted {r.final_submitted_at ? new Date(r.final_submitted_at).toLocaleString() : "—"}
              {r.admin_approved_at && ` · Approved ${new Date(r.admin_approved_at).toLocaleString()}`}</p>
            <p className="text-xs">{acc.filter((a) => a.user_id === r.user_id).map((a) => `${a.page_slug === "code-of-conduct" ? "CoC" : "Agreement"} v${a.version}`).join(" · ")}</p>
          </div>
          {r.admin_approved_at
            ? <Button size="sm" variant="outline" onClick={() => approve(r.user_id, false)}>Withdraw approval</Button>
            : <Button size="sm" onClick={() => approve(r.user_id, true)}>Approve seller</Button>}
        </CardContent></Card>
      ))}
      <Card><CardContent className="p-4">
        <p className="font-semibold text-sm mb-2">Full acceptance history (permanent)</p>
        {acc.map((a) => (
          <p key={a.id} className="text-xs text-muted-foreground">{new Date(a.accepted_at).toLocaleString()} · {names[a.user_id] || a.user_id} {a.member_code && `(${a.member_code})`} · {a.page_slug === "code-of-conduct" ? "Code of Conduct" : "Direct Seller Agreement"} v{a.version} · {a.status}</p>
        ))}
      </CardContent></Card>
    </div>
  );
};

const AdminCompliance = () => (
  <AdminLayout>
    <div className="p-6 space-y-6">
      <h1 className="font-display text-2xl font-bold flex items-center gap-2"><ShieldCheck className="w-6 h-6" /> Compliance</h1>
      <Tabs defaultValue="officers">
        <TabsList>
          <TabsTrigger value="officers">Nodal & Grievance Officers</TabsTrigger>
          <TabsTrigger value="documents">Document Repository</TabsTrigger>
          <TabsTrigger value="grievances">Grievance Tickets</TabsTrigger>
          <TabsTrigger value="agreements">Seller Agreements</TabsTrigger>
        </TabsList>
        <TabsContent value="officers" className="mt-4"><Officers /></TabsContent>
        <TabsContent value="documents" className="mt-4"><Documents /></TabsContent>
        <TabsContent value="grievances" className="mt-4"><Grievances /></TabsContent>
        <TabsContent value="agreements" className="mt-4"><SellerAgreements /></TabsContent>
      </Tabs>
    </div>
  </AdminLayout>
);

export default AdminCompliance;
