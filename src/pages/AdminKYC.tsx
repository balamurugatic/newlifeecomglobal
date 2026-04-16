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
import { ShieldCheck, Search, Check, X, MessageCircle, Eye } from "lucide-react";

type KycRow = {
  id: string;
  user_id: string;
  status: string;
  aadhar_front_url: string | null;
  aadhar_back_url: string | null;
  pan_url: string | null;
  photo_url: string | null;
  aadhar_number: string | null;
  pan_number: string | null;
  rejection_reason: string | null;
  submitted_at: string | null;
  profile?: { full_name: string; mobile: string | null };
};

const AdminKYC = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [rows, setRows] = useState<KycRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("pending");
  const [selected, setSelected] = useState<KycRow | null>(null);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");

  const load = async () => {
    setLoading(true);
    const { data: kycList } = await supabase.from("user_kyc").select("*").order("submitted_at", { ascending: false });
    if (!kycList) { setLoading(false); return; }
    const userIds = kycList.map(k => k.user_id);
    const { data: profiles } = await supabase.from("profiles").select("user_id, full_name, mobile").in("user_id", userIds);
    const map = new Map((profiles || []).map(p => [p.user_id, p]));
    setRows(kycList.map(k => ({ ...k, profile: map.get(k.user_id) as any })) as any);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const openRow = async (row: KycRow) => {
    setSelected(row);
    setReason(row.rejection_reason || "");
    const urls: Record<string, string> = {};
    for (const key of ["aadhar_front_url", "aadhar_back_url", "pan_url", "photo_url"]) {
      const path = (row as any)[key];
      if (path) {
        const { data } = await supabase.storage.from("kyc-documents").createSignedUrl(path, 3600);
        if (data?.signedUrl) urls[key] = data.signedUrl;
      }
    }
    setSignedUrls(urls);
  };

  const updateStatus = async (status: "approved" | "rejected") => {
    if (!selected) return;
    if (status === "rejected" && !reason.trim()) {
      toast({ title: "Provide a rejection reason", variant: "destructive" });
      return;
    }
    const { error } = await supabase.from("user_kyc").update({
      status,
      rejection_reason: status === "rejected" ? reason.trim() : null,
      reviewed_at: new Date().toISOString(),
      reviewed_by: user?.id,
    }).eq("id", selected.id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: `KYC ${status}` });
      setSelected(null);
      load();
    }
  };

  const whatsappNotify = (row: KycRow, status: string) => {
    const mobile = row.profile?.mobile?.replace(/\D/g, "");
    if (!mobile) return toast({ title: "User has no mobile number", variant: "destructive" });
    const num = mobile.length === 10 ? `91${mobile}` : mobile;
    const msg = status === "approved"
      ? `Hello ${row.profile?.full_name}, 🎉 Your KYC has been APPROVED on NEWLIFE GLOBAL. You can now download your ID card and request withdrawals.`
      : `Hello ${row.profile?.full_name}, your KYC needs attention. Reason: ${row.rejection_reason || reason}. Please re-upload corrected documents on your NEWLIFE dashboard.`;
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  const filtered = rows.filter(r => {
    if (tab !== "all" && r.status !== tab) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    return r.profile?.full_name?.toLowerCase().includes(q) ||
      r.profile?.mobile?.includes(search) ||
      r.aadhar_number?.includes(search) ||
      r.pan_number?.toLowerCase().includes(q);
  });

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold flex items-center gap-2">
              <ShieldCheck className="w-6 h-6" /> KYC Approvals
            </h1>
            <p className="text-sm text-muted-foreground">{rows.length} total submissions</p>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
            <Input placeholder="Search name, mobile, Aadhar, PAN..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 w-72" />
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
            {loading ? (
              <p className="text-center py-12 text-muted-foreground">Loading...</p>
            ) : filtered.length === 0 ? (
              <p className="text-center py-12 text-muted-foreground">No submissions</p>
            ) : (
              <div className="grid gap-3">
                {filtered.map(r => (
                  <Card key={r.id}>
                    <CardContent className="p-4 flex items-center justify-between flex-wrap gap-3">
                      <div>
                        <p className="font-semibold text-sm">{r.profile?.full_name || "Unknown"}</p>
                        <p className="text-xs text-muted-foreground">{r.profile?.mobile} · Aadhar: {r.aadhar_number || "—"} · PAN: {r.pan_number || "—"}</p>
                        <p className="text-[10px] text-muted-foreground">Submitted: {r.submitted_at ? new Date(r.submitted_at).toLocaleString() : "—"}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={r.status} />
                        <Button size="sm" variant="outline" onClick={() => openRow(r)}>
                          <Eye className="w-3 h-3 mr-1" /> Review
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              KYC Review — {selected?.profile?.full_name}
              {selected && <StatusBadge status={selected.status} />}
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><Label className="text-xs">Mobile</Label><p>{selected.profile?.mobile || "—"}</p></div>
                <div><Label className="text-xs">Aadhar Number</Label><p className="font-mono">{selected.aadhar_number || "—"}</p></div>
                <div><Label className="text-xs">PAN Number</Label><p className="font-mono">{selected.pan_number || "—"}</p></div>
                <div><Label className="text-xs">Submitted</Label><p>{selected.submitted_at ? new Date(selected.submitted_at).toLocaleString() : "—"}</p></div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { key: "aadhar_front_url", label: "Aadhar Front" },
                  { key: "aadhar_back_url", label: "Aadhar Back" },
                  { key: "pan_url", label: "PAN Card" },
                  { key: "photo_url", label: "Passport Photo" },
                ].map(({ key, label }) => (
                  <div key={key} className="space-y-1">
                    <Label className="text-xs">{label}</Label>
                    {signedUrls[key] ? (
                      <a href={signedUrls[key]} target="_blank" rel="noopener noreferrer">
                        <img src={signedUrls[key]} alt={label} className="w-full h-40 object-cover rounded-lg border hover:opacity-80 transition-opacity" />
                      </a>
                    ) : (
                      <div className="w-full h-40 bg-muted rounded-lg flex items-center justify-center text-xs text-muted-foreground">Not uploaded</div>
                    )}
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <Label>Rejection Reason (required for rejection)</Label>
                <Textarea value={reason} onChange={e => setReason(e.target.value)} placeholder="Document unclear, name mismatch, etc." rows={2} />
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
                    <MessageCircle className="w-4 h-4 mr-2" /> Notify Approval
                  </Button>
                )}
                {selected.status === "rejected" && (
                  <Button variant="outline" onClick={() => whatsappNotify(selected, "rejected")}>
                    <MessageCircle className="w-4 h-4 mr-2" /> Notify Rejection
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

export default AdminKYC;
