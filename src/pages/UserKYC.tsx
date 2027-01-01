import { useEffect, useState } from "react";
import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import StatusBadge from "@/components/user/StatusBadge";
import { Upload, ShieldCheck, FileText, AlertCircle, Camera, Image as ImageIcon } from "lucide-react";

type KycRow = {
  id?: string;
  status: string;
  aadhar_front_url: string | null;
  aadhar_back_url: string | null;
  pan_url: string | null;
  photo_url: string | null;
  aadhar_number: string | null;
  pan_number: string | null;
  rejection_reason: string | null;
};

const empty: KycRow = {
  status: "not_submitted",
  aadhar_front_url: null, aadhar_back_url: null, pan_url: null, photo_url: null,
  aadhar_number: "", pan_number: "", rejection_reason: null,
};

const UserKYC = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [kyc, setKyc] = useState<KycRow>(empty);
  const [files, setFiles] = useState<{ [k: string]: File | null }>({
    aadhar_front: null, aadhar_back: null, pan: null, photo: null,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase.from("user_kyc").select("*").eq("user_id", user.id).maybeSingle();
    if (data) setKyc(data as any);
    setLoading(false);
  };
  useEffect(() => { load(); }, [user]);

  const uploadFile = async (key: string, file: File) => {
    const ext = file.name.split(".").pop();
    const path = `${user!.id}/${key}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("kyc-documents").upload(path, file, { upsert: true });
    if (error) throw error;
    return path;
  };

  const handleSubmit = async () => {
    if (!user) return;
    if (!kyc.aadhar_number?.trim() || !kyc.pan_number?.trim()) {
      toast({ title: "Aadhar and PAN numbers are required", variant: "destructive" });
      return;
    }
    // Require all docs if not previously uploaded
    const missing = ["aadhar_front", "aadhar_back", "pan", "photo"].filter(k => {
      const existing = (kyc as any)[`${k}_url`];
      return !existing && !files[k];
    });
    if (missing.length) {
      toast({ title: "All documents required", description: "Upload Aadhar (front & back), PAN, and Photo.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const updates: any = {
        user_id: user.id,
        aadhar_number: kyc.aadhar_number,
        pan_number: kyc.pan_number,
        status: "pending",
        submitted_at: new Date().toISOString(),
        rejection_reason: null,
      };
      for (const key of ["aadhar_front", "aadhar_back", "pan", "photo"]) {
        const f = files[key];
        if (f) updates[`${key}_url`] = await uploadFile(key, f);
      }
      const { error } = await supabase.from("user_kyc").upsert(updates, { onConflict: "user_id" });
      if (error) throw error;
      toast({ title: "KYC submitted!", description: "Your documents are under review." });
      setFiles({ aadhar_front: null, aadhar_back: null, pan: null, photo: null });
      load();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const locked = kyc.status === "pending" || kyc.status === "approved";

  const FileUpload = ({ k, label }: { k: string; label: string }) => {
    const existing = (kyc as any)[`${k}_url`];
    const f = files[k];
    return (
      <div className="space-y-2">
        <Label className="text-sm">{label}{!existing && " *"}</Label>
        <div className="flex flex-wrap items-center gap-2">
          {([
            { id: "gallery", text: "Gallery", accept: "image/*", capture: undefined, Icon: ImageIcon },
            { id: "camera", text: "Camera", accept: "image/*", capture: "environment" as const, Icon: Camera },
            { id: "pdf", text: "PDF", accept: "application/pdf,.pdf", capture: undefined, Icon: FileText },
          ]).map(({ id, text, accept, capture, Icon }) => (
            <label
              key={id}
              className={`inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium ${locked ? "opacity-50 pointer-events-none" : "cursor-pointer hover:bg-muted"}`}
            >
              <Icon className="w-4 h-4" /> {text}
              <input
                type="file"
                accept={accept}
                capture={capture}
                disabled={locked}
                className="sr-only"
                aria-label={`${label} - ${text}`}
                onChange={(e) => { const nf = e.target.files?.[0]; if (nf) setFiles({ ...files, [k]: nf }); e.target.value = ""; }}
              />
            </label>
          ))}
          {existing && <FileText className="w-4 h-4 text-green-600 flex-shrink-0" />}
        </div>
        {f && <p className="text-[10px] text-primary">New: {f.name}</p>}
        {existing && !f && <p className="text-[10px] text-muted-foreground">✓ Previously uploaded</p>}
      </div>
    );
  };

  return (
    <UserDashboardLayout>
      <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-primary" /> KYC Verification
          </h1>
          <StatusBadge status={kyc.status} />
        </div>

        {kyc.status === "rejected" && kyc.rejection_reason && (
          <Card className="border-red-500/30 bg-red-500/5">
            <CardContent className="p-4 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-sm text-red-700 dark:text-red-400">KYC Rejected</p>
                <p className="text-xs text-muted-foreground mt-1">Reason: {kyc.rejection_reason}</p>
                <p className="text-xs mt-2">Please re-upload corrected documents and submit again.</p>
              </div>
            </CardContent>
          </Card>
        )}

        {kyc.status === "approved" && (
          <Card className="border-green-500/30 bg-green-500/5">
            <CardContent className="p-4 text-sm">
              ✅ Your KYC is approved. You can now download your ID Card and request withdrawals.
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Identity Numbers</CardTitle>
          </CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Aadhar Number *</Label>
              <Input
                value={kyc.aadhar_number || ""}
                onChange={(e) => setKyc({ ...kyc, aadhar_number: e.target.value.replace(/\D/g, "").slice(0, 12) })}
                placeholder="12-digit Aadhar"
                disabled={locked}
              />
            </div>
            <div className="space-y-2">
              <Label>PAN Number *</Label>
              <Input
                value={kyc.pan_number || ""}
                onChange={(e) => setKyc({ ...kyc, pan_number: e.target.value.toUpperCase().slice(0, 10) })}
                placeholder="ABCDE1234F"
                disabled={locked}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Upload className="w-5 h-5" /> Documents
            </CardTitle>
          </CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-4">
            <FileUpload k="aadhar_front" label="Aadhar Card (Front)" />
            <FileUpload k="aadhar_back" label="Aadhar Card (Back)" />
            <FileUpload k="pan" label="PAN Card" />
            <FileUpload k="photo" label="Passport Size Photo" />
          </CardContent>
        </Card>

        {!locked && (
          <Button onClick={handleSubmit} disabled={saving || loading} className="w-full btn-gold rounded-xl">
            {saving ? "Submitting..." : "Submit KYC for Approval"}
          </Button>
        )}

        {kyc.status === "pending" && (
          <p className="text-center text-sm text-muted-foreground">
            Your KYC is being reviewed. You'll be notified once approved.
          </p>
        )}
      </div>
    </UserDashboardLayout>
  );
};

export default UserKYC;
