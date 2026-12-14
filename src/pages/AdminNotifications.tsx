import AdminLayout from "@/components/admin/AdminLayout";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  Bell,
  Save,
  Mail,
  MessageCircle,
  RotateCw,
  Loader2,
  Search,
} from "lucide-react";
import {
  whatsappLinkFor,
  DEFAULT_EMAIL_BODY,
  DEFAULT_WELCOME_MESSAGE,
  DEFAULT_WELCOME_SUBJECT,
} from "@/lib/memberNotifications";

type Settings = {
  id?: boolean;
  email_enabled: boolean;
  whatsapp_enabled: boolean;
  email_subject: string;
  email_body: string;
  whatsapp_template: string;
};

type EventRow = {
  id: string;
  event_key: string;
  member_code: string;
  member_name: string;
  email: string;
  mobile: string;
  sponsor_id: string | null;
  registration_date: string;
  member_status: string;
  email_status: "pending" | "sent" | "failed" | "skipped";
  email_attempts: number;
  email_error: string | null;
  email_sent_at: string | null;
  whatsapp_status: "ready" | "sent" | "skipped";
  created_at: string;
};

const DEFAULT_SETTINGS: Settings = {
  email_enabled: true,
  whatsapp_enabled: true,
  email_subject: DEFAULT_WELCOME_SUBJECT,
  email_body: DEFAULT_EMAIL_BODY,
  whatsapp_template: DEFAULT_WELCOME_MESSAGE,
};

const EMAIL_LABEL: Record<EventRow["email_status"], string> = {
  pending: "Waiting",
  sent: "Sent",
  failed: "Failed",
  skipped: "Off",
};

const EMAIL_TONE: Record<EventRow["email_status"], string> = {
  pending: "bg-amber-100 text-amber-800 border-amber-200",
  sent: "bg-emerald-100 text-emerald-800 border-emerald-200",
  failed: "bg-rose-100 text-rose-800 border-rose-200",
  skipped: "bg-slate-100 text-slate-600 border-slate-200",
};

const AdminNotifications = () => {
  const { toast } = useToast();
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const [settingsRes, eventsRes] = await Promise.all([
      supabase.from("notification_settings").select("*").maybeSingle(),
      supabase
        .from("notification_events")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200),
    ]);

    if (settingsRes.data) setSettings(settingsRes.data as Settings);
    if (eventsRes.error) {
      toast({
        title: "Could not load notifications",
        description: eventsRes.error.message,
        variant: "destructive",
      });
    }
    setEvents((eventsRes.data ?? []) as EventRow[]);
    setLoading(false);
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    setSaving(true);
    const payload = {
      email_enabled: settings.email_enabled,
      whatsapp_enabled: settings.whatsapp_enabled,
      email_subject: settings.email_subject,
      email_body: settings.email_body,
      whatsapp_template: settings.whatsapp_template,
      updated_at: new Date().toISOString(),
    };
    const { error } = settings.id === undefined
      ? await supabase.from("notification_settings").insert({ id: true, ...payload })
      : await supabase.from("notification_settings").update(payload).eq("id", true);
    setSaving(false);
    if (error) {
      toast({ title: "Save failed", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Notification settings saved" });
      load();
    }
  };

  const retry = async (row: EventRow) => {
    setBusyId(row.id);
    const { data, error } = await supabase.functions.invoke("member-notification", {
      body: { action: "retry", event_id: row.id },
    });
    setBusyId(null);
    if (error) {
      toast({ title: "Retry failed", description: error.message, variant: "destructive" });
    } else if (data?.success) {
      toast({ title: `Email re-sent for ${row.member_code}` });
    } else {
      toast({
        title: "Email not sent",
        description: data?.error || "The background service rejected the send.",
        variant: "destructive",
      });
    }
    load();
  };

  const markWhatsappSent = async (row: EventRow) => {
    setBusyId(row.id);
    const { error } = await supabase.functions.invoke("member-notification", {
      body: { action: "whatsapp_sent", event_id: row.id },
    });
    setBusyId(null);
    if (error) {
      toast({ title: "Could not update", description: error.message, variant: "destructive" });
    } else {
      toast({ title: `WhatsApp marked sent for ${row.member_code}` });
      load();
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return events;
    return events.filter((e) =>
      [e.member_code, e.member_name, e.email, e.mobile, e.sponsor_id ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [events, query]);

  const counts = useMemo(
    () => ({
      total: events.length,
      sent: events.filter((e) => e.email_status === "sent").length,
      failed: events.filter((e) => e.email_status === "failed").length,
      pending: events.filter((e) => e.email_status === "pending").length,
    }),
    [events],
  );

  return (
    <AdminLayout>
      <div className="max-w-6xl mx-auto p-6 space-y-6">
        <div className="flex items-center gap-3">
          <Bell className="w-6 h-6 text-primary" />
          <div>
            <h1 className="font-display text-2xl font-bold">Member ID Notifications</h1>
            <p className="text-sm text-muted-foreground">
              Welcome first, then a separate temporary-credentials email and free WhatsApp link for each Member ID.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Notification events", value: counts.total },
            { label: "Emails sent", value: counts.sent },
            { label: "Waiting", value: counts.pending },
            { label: "Failed", value: counts.failed },
          ].map((c) => (
            <Card key={c.label}>
              <CardContent className="pt-4">
                <p className="text-xs text-muted-foreground">{c.label}</p>
                <p className="text-2xl font-bold">{c.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="w-5 h-5 text-primary" /> Email notifications
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
              <div>
                <Label htmlFor="email-enabled" className="cursor-pointer">Send an email for every new Member ID</Label>
                <p className="text-xs text-muted-foreground">
                  The welcome never contains passwords, OTPs, PAN or Aadhaar. Temporary credentials are sent separately and are never stored here.
                </p>
              </div>
              <Switch
                id="email-enabled"
                checked={settings.email_enabled}
                onCheckedChange={(v) => setSettings((s) => ({ ...s, email_enabled: v }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email-subject">Email subject</Label>
              <Input
                id="email-subject"
                value={settings.email_subject}
                onChange={(e) => setSettings((s) => ({ ...s, email_subject: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email-body">Email body</Label>
              <Textarea
                id="email-body"
                rows={12}
                className="font-mono text-xs"
                value={settings.email_body}
                onChange={(e) => setSettings((s) => ({ ...s, email_body: e.target.value }))}
              />
              <p className="text-xs text-muted-foreground">
                Placeholders: {"{{member_name}}"}, {"{{member_id}}"}, {"{{email}}"},
                {"{{login_url}}"}, {"{{sponsor_id}}"}, {"{{registration_date}}"}, {"{{status}}"}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-primary" /> WhatsApp messages
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
              <div>
                <Label htmlFor="wa-enabled" className="cursor-pointer">Offer a WhatsApp message for every new Member ID</Label>
                <p className="text-xs text-muted-foreground">
                  Uses free wa.me links. You or your service center tap the button to send it.
                </p>
              </div>
              <Switch
                id="wa-enabled"
                checked={settings.whatsapp_enabled}
                onCheckedChange={(v) => setSettings((s) => ({ ...s, whatsapp_enabled: v }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="wa-template">WhatsApp message</Label>
              <Textarea
                id="wa-template"
                rows={10}
                className="font-mono text-xs"
                value={settings.whatsapp_template}
                onChange={(e) => setSettings((s) => ({ ...s, whatsapp_template: e.target.value }))}
              />
              <p className="text-xs text-muted-foreground">
                Placeholders: {"{{member_name}}"}, {"{{member_id}}"}, {"{{email}}"},
                {"{{login_url}}"}, {"{{sponsor_id}}"}, {"{{registration_date}}"}, {"{{status}}"}
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button onClick={save} disabled={saving}>
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Save settings
          </Button>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0">
            <CardTitle>Notification history</CardTitle>
            <div className="relative w-64">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Search Member ID, name, email"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground py-6">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading…
              </div>
            ) : filtered.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6">
                No notifications yet. They appear here as soon as a Member ID is created.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Member ID</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Sponsor</TableHead>
                      <TableHead>Date & Time</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>WhatsApp</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="font-mono text-xs">
                          {row.member_code}
                          <Badge variant="outline" className="ml-2 text-[10px]">{row.event_key.startsWith("member-credentials:") ? "Credentials" : "Welcome"}</Badge>
                        </TableCell>
                        <TableCell className="text-xs">
                          {row.member_name}
                          <div className="text-muted-foreground">{row.email}</div>
                        </TableCell>
                        <TableCell className="font-mono text-xs">{row.sponsor_id || "-"}</TableCell>
                        <TableCell className="text-xs whitespace-nowrap">
                          {new Date(row.created_at).toLocaleString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={EMAIL_TONE[row.email_status]}>
                            {EMAIL_LABEL[row.email_status]}
                            {row.email_attempts > 1 ? ` · ${row.email_attempts} tries` : ""}
                          </Badge>
                          {row.email_error && (
                            <div className="text-[11px] text-rose-600 mt-1 max-w-[220px] truncate" title={row.email_error}>
                              {row.email_error}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">
                            {row.whatsapp_status === "sent" ? "Sent" : row.whatsapp_status === "skipped" ? "Off" : "Ready"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <Button
                            size="sm"
                            variant="outline"
                            className="mr-2"
                            disabled={busyId === row.id || !settings.whatsapp_enabled || row.event_key.startsWith("member-credentials:")}
                            title={row.event_key.startsWith("member-credentials:") ? "Credential links are shown only when the temporary password is issued" : "Open welcome WhatsApp message"}
                            onClick={() =>
                              window.open(
                                whatsappLinkFor(settings.whatsapp_template, {
                                  mobile: row.mobile,
                                  memberName: row.member_name,
                                  memberCode: row.member_code,
                                  email: row.email,
                                  sponsorId: row.sponsor_id,
                                  registrationDate: row.registration_date,
                                  status: row.member_status,
                                }),
                                "_blank",
                                "noopener",
                              )
                            }
                          >
                            <MessageCircle className="w-3.5 h-3.5 mr-1" /> Open
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="mr-2"
                            disabled={busyId === row.id || !settings.email_enabled || row.event_key.startsWith("member-credentials:")}
                            title={row.event_key.startsWith("member-credentials:") ? "Passwords are not stored; issue a new temporary password from Member Management" : "Retry welcome email"}
                            onClick={() => retry(row)}
                          >
                            <RotateCw className="w-3.5 h-3.5 mr-1" /> Retry
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busyId === row.id || row.whatsapp_status === "sent"}
                            onClick={() => markWhatsappSent(row)}
                          >
                            Mark sent
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
};

export default AdminNotifications;
