import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, ShieldCheck, FileWarning } from "lucide-react";

type Policy = {
  id: string;
  allow_duplicate_mobile: boolean;
  allow_duplicate_email: boolean;
  allow_duplicate_pan: boolean;
  allow_duplicate_aadhaar: boolean;
  updated_at: string;
};

const AdminRegistrationPolicy = () => {
  const { user, isAdmin, loading } = useAuth();
  const nav = useNavigate();
  const { toast } = useToast();
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) nav("/admin/login");
  }, [user, isAdmin, loading, nav]);

  useEffect(() => {
    if (!user || !isAdmin) return;
    (async () => {
      const { data } = await supabase
        .from("registration_policy")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (data) setPolicy(data as any);
    })();
  }, [user, isAdmin]);

  const toggle = (k: keyof Policy) => async (v: boolean) => {
    if (!policy) return;
    setSaving(true);
    const patch: Record<string, any> = { updated_at: new Date().toISOString(), updated_by: user!.id };
    patch[k] = v;
    const { error } = await supabase
      .from("registration_policy")
      .update(patch as any)
      .eq("id", policy.id);
    setSaving(false);
    if (error) toast({ title: "Save failed", description: error.message, variant: "destructive" });
    else { setPolicy({ ...policy, [k]: v } as Policy); toast({ title: "Policy updated" }); }
  };

  if (loading || !policy) return <div className="min-h-screen flex items-center justify-center"><p>Loading…</p></div>;

  const rows: { key: keyof Policy; label: string; desc: string }[] = [
    { key: "allow_duplicate_mobile", label: "Allow Duplicate Mobile", desc: "When OFF, one mobile number can hold up to 3 member IDs." },
    { key: "allow_duplicate_email", label: "Allow Duplicate Email", desc: "When OFF, one email address = one active member ID." },
    { key: "allow_duplicate_pan", label: "Allow Duplicate PAN", desc: "When OFF, one PAN = one active member ID (enforced at DB level)." },
    { key: "allow_duplicate_aadhaar", label: "Allow Duplicate Aadhaar", desc: "When OFF, one Aadhaar = one active member ID (enforced at DB level)." },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/admin"><Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4" /></Button></Link>
            <h1 className="font-display text-lg font-bold flex items-center gap-2">
              <ShieldCheck className="w-5 h-5" /> Registration Policy
            </h1>
          </div>
          <Link to="/admin/registration-audit"><Button variant="outline" size="sm"><FileWarning className="w-4 h-4 mr-1" /> Audit Logs</Button></Link>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-6 py-8 space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">One Person = One Active Member ID</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {rows.map(r => (
              <div key={r.key} className="flex items-start justify-between gap-4 py-3 border-b last:border-0">
                <div>
                  <Label className="text-sm font-semibold">{r.label}</Label>
                  <p className="text-xs text-muted-foreground mt-0.5">{r.desc}</p>
                </div>
                <Switch
                  checked={Boolean(policy[r.key])}
                  onCheckedChange={toggle(r.key)}
                  disabled={saving}
                />
              </div>
            ))}
            <p className="text-xs text-muted-foreground pt-2">
              Defaults: all toggles OFF (strict mode). Only Super Admins can modify these settings.
              Changes apply to web, admin panel, service center, and API/edge functions.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AdminRegistrationPolicy;
