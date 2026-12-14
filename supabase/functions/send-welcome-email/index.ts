import { getCaller } from "../_shared/caller.ts";
// Branded welcome email via Resend (connector).
// Sends user their login credentials and member details.
// Accepts either { email } directly, or { user_id } to resolve email server-side.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: any, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    let { email, full_name, member_code, password, sponsor_id, user_id } = await req.json();

    const caller = await getCaller(req);
    const privileged = caller.internal || caller.isAdmin;
    if (!privileged && !caller.userId) return json({ error: "Not authenticated" }, 401);
    if (user_id && !privileged && caller.userId !== user_id) {
      return json({ error: "Forbidden" }, 403);
    }
    if (caller.isAdmin && !caller.internal) {
      // Admins may only resend to an existing account; address/details come from stored records
      if (!user_id) return json({ error: "user_id required" }, 400);
      email = undefined; full_name = undefined; member_code = undefined; password = undefined;
    }
    if (!privileged && caller.userId) {
      // Signed-in non-admins can only send to their own account email
      const a = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
      const { data: me } = await a.auth.admin.getUserById(caller.userId);
      email = me?.user?.email;
      user_id = caller.userId;
    }
    // Resolve missing fields from DB if user_id provided
    if (user_id && (!email || !full_name || !member_code)) {
      const admin = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      );
      const [{ data: u }, { data: p }, { data: m }] = await Promise.all([
        admin.auth.admin.getUserById(user_id),
        admin.from("profiles").select("full_name").eq("user_id", user_id).maybeSingle(),
        admin.from("mlm_members").select("member_code").eq("user_id", user_id).maybeSingle(),
      ]);
      email = u?.user?.email || email;
      full_name = full_name || p?.full_name;
      member_code = member_code || m?.member_code;
    }

    if (!email || !full_name) return json({ error: "email and full_name required" }, 400);

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!LOVABLE_API_KEY || !RESEND_API_KEY) {
      console.warn("Email skipped: connector keys missing");
      return json({ success: false, skipped: "no_email_provider" }, 200);
    }

    const loginUrl = "https://newlifeecom.shop/login";
    const html = `<!doctype html><html><body style="margin:0;background:#f4f6f5;font-family:Arial,Helvetica,sans-serif;color:#1a1a1a;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e6e6e6;">
    <div style="background:#0f5132;padding:24px 28px;color:#fff;">
      <h1 style="margin:0;font-size:22px;letter-spacing:.3px;">NEWLIFE GLOBAL</h1>
      <p style="margin:6px 0 0;font-size:12px;opacity:.85;">Your Growth Is Our Mission</p>
    </div>
    <div style="height:4px;background:#d4a72c;"></div>
    <div style="padding:28px;">
      <h2 style="margin:0 0 8px;color:#0f5132;font-size:20px;">Welcome aboard, ${escapeHtml(full_name)}! 🎉</h2>
      <p style="margin:0 0 18px;font-size:14px;line-height:1.5;color:#444;">
        Your NEWLIFE account is ready. Use the credentials below to sign in and start your journey.
      </p>
      <table cellpadding="0" cellspacing="0" style="width:100%;background:#f6fbf7;border:1px solid #d2ead8;border-radius:8px;">
        <tr><td style="padding:14px 16px;"><strong>Member ID:</strong></td>
            <td style="padding:14px 16px;text-align:right;font-family:monospace;">${escapeHtml(member_code || "Pending")}</td></tr>
        <tr><td style="padding:14px 16px;border-top:1px solid #e2efe4;"><strong>Email:</strong></td>
            <td style="padding:14px 16px;border-top:1px solid #e2efe4;text-align:right;">${escapeHtml(email)}</td></tr>
        <tr><td style="padding:14px 16px;border-top:1px solid #e2efe4;"><strong>Password:</strong></td>
            <td style="padding:14px 16px;border-top:1px solid #e2efe4;text-align:right;font-family:monospace;">${escapeHtml(password || "(shared with you at registration)")}</td></tr>
        ${sponsor_id ? `<tr><td style="padding:14px 16px;border-top:1px solid #e2efe4;"><strong>Sponsor:</strong></td>
            <td style="padding:14px 16px;border-top:1px solid #e2efe4;text-align:right;">${escapeHtml(sponsor_id)}</td></tr>` : ""}
      </table>
      <div style="text-align:center;margin:26px 0;">
        <a href="${loginUrl}" style="background:#0f5132;color:#fff;text-decoration:none;padding:12px 28px;border-radius:8px;font-weight:600;display:inline-block;">Sign in to your dashboard</a>
      </div>
      <p style="font-size:13px;color:#555;line-height:1.5;">
        Your Welcome Letter and GST Invoice are available inside your dashboard under
        <strong>My Documents</strong>. For help, reply to this email or message us on WhatsApp.
      </p>
      <p style="font-size:12px;color:#888;margin-top:24px;">— NEWLIFE GLOBAL Team</p>
    </div>
    <div style="background:#0f5132;color:#cfe6d6;font-size:11px;padding:14px 28px;text-align:center;">
      NEWLIFE GLOBAL E-COMMERCE PVT LTD · newlifeecom.shop
    </div>
  </div>
</body></html>`;

    const res = await fetch(`${GATEWAY_URL}/emails`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "X-Connection-Api-Key": RESEND_API_KEY,
      },
      body: JSON.stringify({
        from: "NEWLIFE GLOBAL <onboarding@resend.dev>",
        to: [email],
        subject: `Welcome to NEWLIFE GLOBAL — your Member ID ${member_code || ""}`.trim(),
        html,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error("Resend error", res.status, data);
      return json({ success: false, error: data }, 200);
    }
    return json({ success: true, id: data?.id });
  } catch (e: any) {
    console.error("send-welcome-email error", e);
    return json({ error: e?.message || String(e) }, 500);
  }
});

function escapeHtml(s: string) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}
