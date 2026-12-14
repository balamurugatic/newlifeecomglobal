// Admin tooling for Member ID notifications.
//
//   POST { action: "retry", event_id }         -> re-send the email for one Member ID
//   POST { action: "whatsapp_sent", event_id } -> mark the WhatsApp message as sent
//
// Only admins (or internal callers) may use it. Delivery failures are reported
// back, never thrown, so the Admin panel can show them.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { getCaller } from "../_shared/caller.ts";
import {
  DEFAULT_SETTINGS,
  sendMemberIdEmail,
  notificationPlaceholders,
  type NotificationSettings,
} from "../_shared/memberNotifications.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const caller = await getCaller(req);
  if (!caller.isAdmin) return json({ error: "Admin access required" }, 403);

  let body: { action?: string; event_id?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request body" }, 400);
  }

  const eventId = String(body.event_id ?? "").trim();
  if (!eventId) return json({ error: "event_id is required" }, 400);

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const { data: event, error: eventError } = await admin
    .from("notification_events")
    .select("*")
    .eq("id", eventId)
    .maybeSingle();

  if (eventError) return json({ error: eventError.message }, 500);
  if (!event) return json({ error: "Notification not found" }, 404);

  if (body.action === "whatsapp_sent") {
    const { error } = await admin
      .from("notification_events")
      .update({ whatsapp_status: "sent", whatsapp_sent_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("id", eventId);
    if (error) return json({ error: error.message }, 500);
    return json({ success: true });
  }

  if (body.action !== "retry") return json({ error: "Unknown action" }, 400);
  if (String(event.event_key).startsWith("member-credentials:")) {
    return json({
      error: "Credential emails cannot be resent because the password is not stored. Issue a new temporary password from Member Management.",
    }, 400);
  }

  const { data: settingsRow } = await admin
    .from("notification_settings")
    .select("email_enabled,whatsapp_enabled,email_subject,email_body,whatsapp_template")
    .eq("id", true)
    .maybeSingle();

  const settings: NotificationSettings = {
    email_enabled: settingsRow?.email_enabled ?? true,
    whatsapp_enabled: settingsRow?.whatsapp_enabled ?? true,
    email_subject: settingsRow?.email_subject || DEFAULT_SETTINGS.email_subject,
    email_body: settingsRow?.email_body || DEFAULT_SETTINGS.email_body,
    whatsapp_template: settingsRow?.whatsapp_template || DEFAULT_SETTINGS.whatsapp_template,
  };

  if (!settings.email_enabled) {
    return json({ success: false, error: "Email notifications are switched off in settings" }, 200);
  }

  const placeholders = notificationPlaceholders({
    memberCode: event.member_code,
    memberName: event.member_name,
    email: event.email,
    mobile: event.mobile,
    sponsorId: event.sponsor_id,
    registrationDate: event.registration_date,
    status: event.member_status,
  });

  const result = await sendMemberIdEmail(
    admin,
    settings,
    placeholders,
    event.email,
    `${event.event_key}:retry:${Date.now()}`,
  );

  const attempts = Number(event.email_attempts || 0) + 1;
  await admin
    .from("notification_events")
    .update({
      email_status: result.ok ? "sent" : "failed",
      email_attempts: attempts,
      email_error: result.ok ? null : result.error ?? "Unknown error",
      email_sent_at: result.ok ? new Date().toISOString() : event.email_sent_at,
      updated_at: new Date().toISOString(),
    })
    .eq("id", eventId);

  return json({ success: result.ok, attempts, error: result.error ?? null });
});
