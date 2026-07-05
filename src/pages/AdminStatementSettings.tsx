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
import { FileText, Save, Send, Mail, Loader2 } from "lucide-react";

type Settings = {
  id?: string;
  weekly_enabled: boolean;
  monthly_enabled: boolean;
  show_member_photo: boolean;
  show_bank_details: boolean;
  footer_note: string;
  watermark_text: string;
  auto_email_weekly: boolean;
  auto_email_monthly: boolean;
  last_weekly_run_at?: string | null;
  last_monthly_run_at?: string | null;
};

const DEFAULTS: Settings = {
  weekly_enabled: true,
  monthly_enabled: true,
  show_member_photo: true,
  show_bank_details: false,
  footer_note: "System generated statement. Your Growth Is Our Mission.",
  watermark_text: "NEWLIFE",
  auto_email_weekly: false,
  auto_email_monthly: false,
};

const AdminStatementSettings = () => {
  const { toast } = useToast();
  const [s, setS] = useState<Settings>(DEFAULTS);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState<"weekly" | "monthly" | "user" | null>(null);
  const [singleEmail, setSingleEmail] = useState("");
  const [singlePeriod, setSinglePeriod] = useState<"weekly" | "monthly">("weekly");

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

  const sendBulk = async (period: "weekly" | "monthly") => {
    setSending(period);
    const { data, error } = await supabase.functions.invoke("send-statement-email", {
      body: { period, allMembers: true },
    });
    setSending(null);
    if (error) toast({ title: "Send failed", description: error.message, variant: "destructive" });
    else toast({ title: `${period === "monthly" ? "Monthly" : "Weekly"} statements queued`, description: `Sent: ${data?.sent} · Skipped: ${data?.skipped} · Failed: ${data?.failed}` });
  };

  const sendOne = async () => {
    if (!singleEmail) return toast({ title: "Enter member email", variant: "destructive" });
    setSending("user");
    // Look up user_id by profile email
    const { data: prof } = await supabase.from("profiles").select("user_id").eq("email", singleEmail.trim()).maybeSingle();
    if (!prof?.user_id) { setSending(null); return toast({ title: "Member not found", variant: "destructive" }); }
    const { data, error } = await supabase.functions.invoke("send-statement-email", {
      body: { period: singlePeriod, userIds: [prof.user_id] },
    });
    setSending(null);
    if (error) toast({ title: "Send failed", description: error.message, variant: "destructive" });
    else toast({ title: "Statement sent", description: `Sent: ${data?.sent} · Failed: ${data?.failed}` });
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
          <CardHeader><CardTitle className="flex items-center gap-2"><Mail className="w-5 h-5 text-primary" /> Automatic Email Delivery</CardTitle></CardHeader>
          <CardContent className="pt-2">
            {row("Auto-email Weekly Statement", "auto_email_weekly", "Every Monday, email last week's income statement to all members.")}
            {row("Auto-email Monthly Statement", "auto_email_monthly", "On the 1st of every month, email last month's income statement to all members.")}
            <div className="pt-3 text-xs text-muted-foreground">
              {s.last_weekly_run_at && <p>Last weekly run: {new Date(s.last_weekly_run_at).toLocaleString()}</p>}
              {s.last_monthly_run_at && <p>Last monthly run: {new Date(s.last_monthly_run_at).toLocaleString()}</p>}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Send className="w-5 h-5 text-primary" /> Send Now (Manual)</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => sendBulk("weekly")} disabled={sending !== null} className="btn-gold">
                {sending === "weekly" ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Send className="w-4 h-4 mr-1" />}
                Email Weekly to All Members
              </Button>
              <Button onClick={() => sendBulk("monthly")} disabled={sending !== null} variant="outline">
                {sending === "monthly" ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Send className="w-4 h-4 mr-1" />}
                Email Monthly to All Members
              </Button>
            </div>

            <div className="border-t border-border pt-4 space-y-3">
              <Label>Send to a single member (by email)</Label>
              <div className="flex flex-wrap gap-2">
                <Input placeholder="member@example.com" value={singleEmail} onChange={(e) => setSingleEmail(e.target.value)} className="flex-1 min-w-[220px]" />
                <select className="border border-input bg-background rounded-md px-3 h-10 text-sm" value={singlePeriod} onChange={(e) => setSinglePeriod(e.target.value as any)}>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
                <Button onClick={sendOne} disabled={sending !== null}>
                  {sending === "user" ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Send className="w-4 h-4 mr-1" />} Send
                </Button>
              </div>
            </div>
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
