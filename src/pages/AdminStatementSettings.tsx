import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { FileText, Save } from "lucide-react";

type Settings = {
  id?: string;
  weekly_enabled: boolean;
  monthly_enabled: boolean;
  show_member_photo: boolean;
  show_bank_details: boolean;
  footer_note: string;
  watermark_text: string;
};

const DEFAULTS: Settings = {
  weekly_enabled: true,
  monthly_enabled: true,
  show_member_photo: true,
  show_bank_details: false,
  footer_note: "System generated statement. Your Growth Is Our Mission.",
  watermark_text: "NEWLIFE",
};

const AdminStatementSettings = () => {
  const { toast } = useToast();
  const [s, setS] = useState<Settings>(DEFAULTS);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase.from("statement_settings").select("*").limit(1).maybeSingle().then(({ data }) => {
      if (data) setS(data as any);
    });
  }, []);

  const save = async () => {
    setSaving(true);
    const payload = { ...s, updated_at: new Date().toISOString() };
    const { error } = s.id
      ? await supabase.from("statement_settings").update(payload).eq("id", s.id)
      : await supabase.from("statement_settings").insert(payload);
    setSaving(false);
    if (error) toast({ title: "Save failed", description: error.message, variant: "destructive" });
    else toast({ title: "Settings saved" });
  };

  const row = (label: string, key: keyof Settings, desc?: string) => (
    <div className="flex items-start justify-between gap-4 py-3 border-b border-border last:border-0">
      <div>
        <p className="font-medium">{label}</p>
        {desc && <p className="text-xs text-muted-foreground">{desc}</p>}
      </div>
      <Switch checked={!!s[key]} onCheckedChange={(v) => setS({ ...s, [key]: v })} />
    </div>
  );

  return (
    <AdminLayout>
      <div className="max-w-3xl mx-auto p-6 space-y-6">
        <h1 className="font-display text-2xl font-bold flex items-center gap-2">
          <FileText className="w-6 h-6 text-primary" /> Income Statement Settings
        </h1>

        <Card>
          <CardHeader><CardTitle>Member Statement Controls</CardTitle></CardHeader>
          <CardContent className="pt-2">
            {row("Enable Weekly Statement", "weekly_enabled", "Members can download weekly income statement from their dashboard.")}
            {row("Enable Monthly Statement", "monthly_enabled", "Members can download monthly income statement from their dashboard.")}
            {row("Show Member Photo", "show_member_photo", "Display the member's profile photo on the statement PDF.")}
            {row("Show Bank Details", "show_bank_details", "Include partial bank details on payout-related statements.")}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Branding</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Watermark Text</Label>
              <Input value={s.watermark_text} onChange={(e) => setS({ ...s, watermark_text: e.target.value })} />
            </div>
            <div>
              <Label>Footer Note</Label>
              <Textarea rows={3} value={s.footer_note} onChange={(e) => setS({ ...s, footer_note: e.target.value })} />
            </div>
          </CardContent>
        </Card>

        <Button onClick={save} disabled={saving} className="btn-gold">
          <Save className="w-4 h-4 mr-1" /> {saving ? "Saving…" : "Save Settings"}
        </Button>
      </div>
    </AdminLayout>
  );
};

export default AdminStatementSettings;
