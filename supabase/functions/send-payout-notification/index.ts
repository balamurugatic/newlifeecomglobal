import { getCaller } from "../_shared/caller.ts";
// Send notification email via Resend gateway
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  {
    const caller = await getCaller(req);
    if (!caller.internal && !caller.isAdmin) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
  }

  try {
    const { payout_request_id, event } = await req.json();
    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE);
    const { data: pr } = await supabase.from("payout_requests").select("*").eq("id", payout_request_id).single();
    if (!pr) throw new Error("Not found");
    const { data: profile } = await supabase.from("profiles").select("full_name").eq("user_id", pr.user_id).single();

    // Get user email from auth
    const { data: userData } = await supabase.auth.admin.getUserById(pr.user_id);
    const email = userData?.user?.email;
    if (!email) {
      await supabase.from("payout_logs").insert({ payout_request_id: pr.id, user_id: pr.user_id, action: "notification_sent", details: { skipped: "no_email" } });
      return new Response(JSON.stringify({ skipped: "no_email" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!LOVABLE_API_KEY || !RESEND_API_KEY) throw new Error("Missing keys");

    const subjects: Record<string, string> = {
      initiated: `Your payout of Rs.${pr.amount} has been initiated`,
      approved: `Your payout of Rs.${pr.amount} was approved`,
      success: `Payout Successful - Rs.${pr.amount} sent`,
      failed: `Payout Failed - Rs.${pr.amount}`,
    };
    const messages: Record<string, string> = {
      initiated: "Your weekly payout request has been created and is being processed.",
      approved: "An admin has approved your payout. It will be processed shortly.",
      success: `Your payout of <b>Rs.${pr.amount}</b> has been successfully transferred. Transaction ID: <code>${pr.transaction_id}</code>`,
      failed: `Unfortunately your payout of Rs.${pr.amount} could not be processed. The amount has been refunded to your wallet. Reason: ${pr.failure_reason || "Gateway error"}`,
    };

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#f9f9f9;padding:24px;">
        <div style="background:#0a6630;padding:20px;border-radius:8px 8px 0 0;">
          <h1 style="color:#fff;margin:0;font-size:20px;">NEWLIFE GLOBAL ECOMMERCE</h1>
          <p style="color:#d4a72c;margin:4px 0 0;font-size:12px;">Your Growth Is Our Mission</p>
        </div>
        <div style="background:#fff;padding:24px;border-radius:0 0 8px 8px;">
          <h2 style="color:#0a6630;">Hi ${profile?.full_name ?? "Distributor"},</h2>
          <p style="font-size:15px;color:#333;line-height:1.6;">${messages[event] ?? messages.initiated}</p>
          ${event === "success" ? `<p style="background:#f0f9f4;padding:12px;border-left:3px solid #0a6630;color:#0a6630;font-weight:bold;">Amount: Rs.${pr.amount}</p>` : ""}
          <p style="color:#666;font-size:12px;margin-top:24px;">View your payout history in the dashboard at any time.</p>
        </div>
      </div>
    `;

    const resp = await fetch(`${GATEWAY_URL}/emails`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${LOVABLE_API_KEY}`, "X-Connection-Api-Key": RESEND_API_KEY },
      body: JSON.stringify({
        from: "NEWLIFE Payouts <onboarding@resend.dev>",
        to: [email],
        subject: subjects[event] ?? subjects.initiated,
        html,
      }),
    });
    const result = await resp.json();

    await supabase.from("payout_logs").insert({
      payout_request_id: pr.id, user_id: pr.user_id, action: "notification_sent",
      details: { event, email, response: result },
    });

    return new Response(JSON.stringify({ success: resp.ok, result }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
