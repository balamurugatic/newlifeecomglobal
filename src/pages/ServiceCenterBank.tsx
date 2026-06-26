import ServiceCenterLayout from "@/components/ServiceCenterLayout";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Landmark } from "lucide-react";

const ServiceCenterBank = () => {
  const { user } = useAuth();
  const [centerId, setCenterId] = useState<string | null>(null);
  const [form, setForm] = useState({ account_holder: "", bank_name: "", account_number: "", ifsc_code: "", upi_id: "" });
  const [existingId, setExistingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: sc } = await supabase.from("service_centers").select("id").eq("user_id", user.id).maybeSingle();
      if (!sc) return;
      setCenterId(sc.id);
      const { data } = await supabase.from("service_center_bank_details").select("*").eq("center_id", sc.id).maybeSingle();
      if (data) {
        setExistingId((data as any).id);
        setForm({
          account_holder: (data as any).account_holder || "",
          bank_name: (data as any).bank_name || "",
          account_number: (data as any).account_number || "",
          ifsc_code: (data as any).ifsc_code || "",
          upi_id: (data as any).upi_id || "",
        });
      }
    })();
  }, [user]);

  const save = async () => {
    if (!centerId) return;
    if (!form.account_holder || !form.bank_name || !form.account_number || !form.ifsc_code) {
      return toast.error("All bank fields are required");
    }
    setSaving(true);
    const payload = { ...form, center_id: centerId, upi_id: form.upi_id || null };
    const { error } = existingId
      ? await supabase.from("service_center_bank_details").update(payload).eq("id", existingId)
      : await supabase.from("service_center_bank_details").insert(payload);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Bank details saved");
  };

  return (
    <ServiceCenterLayout>
      <div className="p-4 md:p-6 max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Bank Details</h1>
          <p className="text-sm text-muted-foreground">Required to request withdrawals from your wallet</p>
        </div>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Landmark className="w-5 h-5" /> Account Information</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div><Label>Account Holder Name *</Label><Input value={form.account_holder} onChange={(e) => setForm({ ...form, account_holder: e.target.value })} /></div>
            <div><Label>Bank Name *</Label><Input value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} /></div>
            <div className="grid md:grid-cols-2 gap-3">
              <div><Label>Account Number *</Label><Input value={form.account_number} onChange={(e) => setForm({ ...form, account_number: e.target.value })} /></div>
              <div><Label>IFSC Code *</Label><Input value={form.ifsc_code} onChange={(e) => setForm({ ...form, ifsc_code: e.target.value.toUpperCase() })} /></div>
            </div>
            <div><Label>UPI ID (Optional)</Label><Input value={form.upi_id} onChange={(e) => setForm({ ...form, upi_id: e.target.value })} placeholder="name@upi" /></div>
            <Button onClick={save} disabled={saving} className="w-full">{saving ? "Saving..." : existingId ? "Update Bank Details" : "Save Bank Details"}</Button>
          </CardContent>
        </Card>
      </div>
    </ServiceCenterLayout>
  );
};

export default ServiceCenterBank;
