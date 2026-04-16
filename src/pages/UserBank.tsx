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
import { Landmark, AlertCircle, Save } from "lucide-react";

type Bank = {
  account_holder_name: string;
  bank_name: string;
  account_number: string;
  ifsc_code: string;
  upi_id: string;
  status: string;
  rejection_reason: string | null;
};

const empty: Bank = {
  account_holder_name: "", bank_name: "", account_number: "", ifsc_code: "", upi_id: "",
  status: "not_submitted", rejection_reason: null,
};

const UserBank = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [bank, setBank] = useState<Bank>(empty);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase.from("user_bank_details").select("*").eq("user_id", user.id).maybeSingle();
    if (data) setBank({ ...empty, ...(data as any) });
    setLoading(false);
  };
  useEffect(() => { load(); }, [user]);

  const handleSave = async () => {
    if (!user) return;
    if (!bank.account_holder_name.trim() || !bank.bank_name.trim() || !bank.account_number.trim() || !bank.ifsc_code.trim()) {
      toast({ title: "Required fields missing", description: "Account holder, bank name, account number and IFSC are required.", variant: "destructive" });
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("user_bank_details").upsert({
      user_id: user.id,
      account_holder_name: bank.account_holder_name.trim(),
      bank_name: bank.bank_name.trim(),
      account_number: bank.account_number.trim(),
      ifsc_code: bank.ifsc_code.trim().toUpperCase(),
      upi_id: bank.upi_id.trim() || null,
      status: "pending",
      submitted_at: new Date().toISOString(),
      rejection_reason: null,
    }, { onConflict: "user_id" });
    setSaving(false);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Bank details submitted!", description: "Awaiting admin approval." });
      load();
    }
  };

  const locked = bank.status === "pending" || bank.status === "approved";

  return (
    <UserDashboardLayout>
      <div className="max-w-2xl mx-auto px-6 py-8 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <Landmark className="w-6 h-6 text-primary" /> Bank Details
          </h1>
          <StatusBadge status={bank.status} />
        </div>

        {bank.status === "rejected" && bank.rejection_reason && (
          <Card className="border-red-500/30 bg-red-500/5">
            <CardContent className="p-4 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-sm text-red-700 dark:text-red-400">Rejected</p>
                <p className="text-xs text-muted-foreground mt-1">Reason: {bank.rejection_reason}</p>
              </div>
            </CardContent>
          </Card>
        )}

        {bank.status === "approved" && (
          <Card className="border-green-500/30 bg-green-500/5">
            <CardContent className="p-4 text-sm">✅ Bank details verified.</CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Account Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Account Holder Name *</Label>
              <Input value={bank.account_holder_name} onChange={e => setBank({ ...bank, account_holder_name: e.target.value })} disabled={locked} maxLength={100} />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Bank Name *</Label>
                <Input value={bank.bank_name} onChange={e => setBank({ ...bank, bank_name: e.target.value })} placeholder="State Bank of India" disabled={locked} maxLength={100} />
              </div>
              <div className="space-y-2">
                <Label>IFSC Code *</Label>
                <Input value={bank.ifsc_code} onChange={e => setBank({ ...bank, ifsc_code: e.target.value.toUpperCase() })} placeholder="SBIN0001234" disabled={locked} maxLength={11} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Account Number *</Label>
              <Input value={bank.account_number} onChange={e => setBank({ ...bank, account_number: e.target.value.replace(/\s/g, "") })} disabled={locked} maxLength={20} />
            </div>
            <div className="space-y-2">
              <Label>UPI ID (optional)</Label>
              <Input value={bank.upi_id} onChange={e => setBank({ ...bank, upi_id: e.target.value })} placeholder="yourname@upi" disabled={locked} maxLength={50} />
            </div>
            {!locked && (
              <Button onClick={handleSave} disabled={saving || loading} className="w-full btn-gold rounded-xl">
                <Save className="w-4 h-4 mr-2" />
                {saving ? "Submitting..." : bank.status === "rejected" ? "Resubmit for Approval" : "Submit for Approval"}
              </Button>
            )}
            {bank.status === "pending" && (
              <p className="text-xs text-center text-muted-foreground">Your bank details are under review.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </UserDashboardLayout>
  );
};

export default UserBank;
