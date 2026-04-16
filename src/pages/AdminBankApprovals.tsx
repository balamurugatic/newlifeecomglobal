import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import StatusBadge from "@/components/user/StatusBadge";
import { Landmark, Search, Check, X, MessageCircle, Eye } from "lucide-react";

type Bank = {
  id: string;
  user_id: string;
  account_holder_name: string;
  bank_name: string;
  account_number: string;
  ifsc_code: string;
  upi_id: string | null;
  status: string;
  rejection_reason: string | null;
  submitted_at: string;
  profile?: { full_name: string; mobile: string | null };
};

const AdminBankApprovals = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [rows, setRows] = useState<Bank[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("pending");
  const [selected, setSelected] = useState<Bank | null>(null);
  const [reason, setReason] = useState("");

  const load = async () => {
    setLoading(true);
    const { data: list } = await supabase.from("user_bank_details").select("*").order("submitted_at", { ascending: false });
    if (!list) { setLoading(false); return; }
    const ids = list.map(r => r.user_id);
    const { data: profiles } = await supabase.from("profiles").select("user_id, full_name, mobile").in("user_id", ids);
    const map = new Map((profiles || []).map(p => [p.user_id, p]));
    setRows(list.map(r => ({ ...r, profile: map.get(r.user_id) as any })) as any);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const updateStatus = async (status: "approved" | "rejected") => {
    if (!selected) return;
    if (status === "rejected" && !reason.trim()) return toast({ title: "Provide a reason", variant: "destructive" });
    const { error } = await supabase.from("user_bank_details").update({
      status,
      rejection_reason: status === "rejected" ? reason.trim() : null,
      reviewed_at: new Date().toISOString(),
      reviewed_by: user?.id,
    }).eq("id", selected.id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else { toast({ title: `Bank ${status}` }); setSelected(null); load(); }
  };

  const whatsappNotify = (row: Bank, status: string) => {
    const mobile = row.profile?.mobile?.replace(/\D/g, "");
    if (!mobile) return toast({ title: "No mobile", variant: "destructive" });
    const num = mobile.length === 10 ? `91${mobile}` : mobile;
    const msg = status === "approved"
      ? `Hello ${row.profile?.full_name}, ✅ Your bank details have been APPROVED on NEWLIFE GLOBAL. You can now request withdrawals.`
      : `Hello ${row.profile?.full_name}, your bank details need correction. Reason: ${row.rejection_reason || reason}.`;
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  const filtered = rows.filter(r => {
    if (tab !== "all" && r.status !== tab) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    return r.profile?.full_name?.toLowerCase().includes(q) ||
      r.profile?.mobile?.includes(search) ||
      r.account_number?.includes(search) ||
      r.ifsc_code?.toLowerCase().includes(q);
  });

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold flex items-center gap-2">
              <Landmark className="w-6 h-6" /> Bank Approvals
            </h1>
            <p className="text-sm text-muted-foreground">{rows.length} total submissions</p>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
            <Input placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 w-72" />
          </div>
        </div>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="pending">Pending ({rows.filter(r => r.status === "pending").length})</TabsTrigger>
            <TabsTrigger value="approved">Approved ({rows.filter(r => r.status === "approved").length})</TabsTrigger>
            <TabsTrigger value="rejected">Rejected ({rows.filter(r => r.status === "rejected").length})</TabsTrigger>
            <TabsTrigger value="all">All</TabsTrigger>
          </TabsList>
          <TabsContent value={tab} className="mt-4">
            {loading ? <p className="text-center py-12 text-muted-foreground">Loading...</p> :
              filtered.length === 0 ? <p className="text-center py-12 text-muted-foreground">No submissions</p> :
                <div className="grid gap-3">
                  {filtered.map(r => (
                    <Card key={r.id}>
                      <CardContent className="p-4 flex items-center justify-between flex-wrap gap-3">
                        <div>
                          <p className="font-semibold text-sm">{r.profile?.full_name}</p>
                          <p className="text-xs text-muted-foreground">{r.bank_name} · A/C: ****{r.account_number.slice(-4)} · IFSC: {r.ifsc_code}</p>
                          <p className="text-[10px] text-muted-foreground">Holder: {r.account_holder_name}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={r.status} />
                          <Button size="sm" variant="outline" onClick={() => { setSelected(r); setReason(r.rejection_reason || ""); }}>
                            <Eye className="w-3 h-3 mr-1" /> Review
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
            }
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              Bank Review — {selected?.profile?.full_name}
              {selected && <StatusBadge status={selected.status} />}
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><Label className="text-xs">Account Holder</Label><p>{selected.account_holder_name}</p></div>
                <div><Label className="text-xs">Bank</Label><p>{selected.bank_name}</p></div>
                <div><Label className="text-xs">Account Number</Label><p className="font-mono">{selected.account_number}</p></div>
                <div><Label className="text-xs">IFSC</Label><p className="font-mono">{selected.ifsc_code}</p></div>
                <div><Label className="text-xs">UPI</Label><p className="font-mono">{selected.upi_id || "—"}</p></div>
                <div><Label className="text-xs">Mobile</Label><p>{selected.profile?.mobile || "—"}</p></div>
              </div>
              <div className="space-y-2">
                <Label>Rejection Reason (required for rejection)</Label>
                <Textarea value={reason} onChange={e => setReason(e.target.value)} rows={2} />
              </div>
              <div className="flex flex-wrap gap-2 pt-2 border-t">
                <Button onClick={() => updateStatus("approved")} className="bg-green-600 hover:bg-green-700 text-white">
                  <Check className="w-4 h-4 mr-2" /> Approve
                </Button>
                <Button onClick={() => updateStatus("rejected")} variant="destructive">
                  <X className="w-4 h-4 mr-2" /> Reject
                </Button>
                {selected.status === "approved" && (
                  <Button variant="outline" onClick={() => whatsappNotify(selected, "approved")}>
                    <MessageCircle className="w-4 h-4 mr-2" /> Notify
                  </Button>
                )}
                {selected.status === "rejected" && (
                  <Button variant="outline" onClick={() => whatsappNotify(selected, "rejected")}>
                    <MessageCircle className="w-4 h-4 mr-2" /> Notify
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default AdminBankApprovals;
