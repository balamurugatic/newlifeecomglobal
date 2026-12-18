// Compatibility entry point for welcome emails from older screens.
// Resolves member details server-side and sends only for active members.
// Activation and welcome retries never change a member's password.
// Requested password resets use the separate protected admin-reset-password function.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";
import { getCaller } from "../_shared/caller.ts";
import { recordMemberNotification } from "../_shared/memberNotifications.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const BodySchema = z.object({
  user_id: z.string().uuid().optional(),
  email: z.string().email().optional(),
  full_name: z.string().max(200).optional(),
  member_code: z.string().max(100).optional(),
  sponsor_id: z.string().max(100).optional(),
  // Accept legacy callers without ever issuing credentials during activation.
  issue_credentials: z.boolean().optional().default(false),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return json({ error: "Invalid request body" }, 400);
  }
  const parsed = BodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return json({ error: parsed.error.flatten().fieldErrors }, 400);
  }

  const caller = await getCaller(req);
  if (!caller.internal && !caller.userId) return json({ error: "Not authenticated" }, 401);

  // A signed-in member can only trigger their own welcome. Only an admin or
  // internal caller may name another account. Welcome sends cannot reset passwords.
  const targetUserId = caller.internal || caller.isAdmin ? parsed.data.user_id : caller.userId;
  if (!targetUserId) return json({ error: "user_id is required" }, 400);

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const [{ data: authData }, { data: profile }, { data: member }] = await Promise.all([
    admin.auth.admin.getUserById(targetUserId),
    admin.from("profiles").select("full_name,mobile").eq("user_id", targetUserId).maybeSingle(),
    admin
      .from("mlm_members")
      .select("member_code,sponsor_id,status,registration_status,created_at")
      .eq("user_id", targetUserId)
      .maybeSingle(),
  ]);

  const email = authData.user?.email;
  if (!email || !profile || !member?.member_code) {
    return json({ error: "Active member account details were not found" }, 404);
  }
  if (member.status !== "active") {
    return json({ success: false, skipped: "member_not_active" });
  }

  let sponsorCode: string | null = null;
  if (member.sponsor_id) {
    const { data: sponsor } = await admin
      .from("mlm_members")
      .select("member_code")
      .eq("id", member.sponsor_id)
      .maybeSingle();
    sponsorCode = sponsor?.member_code ?? null;
  }

  const eventKey = `member-registration:${member.member_code}`;
  const { data: existing } = await admin.from("notification_events").select("id").eq("event_key", eventKey).maybeSingle();

  const notificationInput = {
    memberCode: member.member_code,
    userId: targetUserId,
    memberName: profile.full_name || "NEWLIFE Member",
    email,
    mobile: profile.mobile || "",
    sponsorId: sponsorCode,
    registrationDate: String(member.created_at || "").slice(0, 10),
    status: "Active",
  };

  let welcomeStatus = "skipped";
  let welcomeWaLink: string | null = null;
  let welcomeError: string | null = null;

  if (existing) {
    if (!caller.internal && !caller.isAdmin) {
      welcomeStatus = "skipped";
    } else {
      const { data, error } = await admin.functions.invoke("member-notification", {
        body: { action: "retry", event_id: existing.id },
      });
      if (error) welcomeError = error.message;
      else {
        welcomeStatus = data?.success ? "sent" : "failed";
        welcomeError = data?.error ?? null;
      }
    }
  } else {
    const result = await recordMemberNotification(admin, notificationInput);
    welcomeStatus = result.emailStatus;
    welcomeWaLink = result.waLink;
    welcomeError = result.error ?? null;
  }

  return json({
    success: !welcomeError,
    email_status: welcomeStatus,
    whatsapp_status: welcomeWaLink ? "ready" : "skipped",
    wa_link: welcomeWaLink,
    credentials_status: "not_requested",
    credentials_wa_link: null,
    error: welcomeError || null,
  });
});
