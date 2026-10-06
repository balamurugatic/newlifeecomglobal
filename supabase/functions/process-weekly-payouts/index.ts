import { getCaller } from "../_shared/caller.ts";
// Smart Hybrid Payout Cycle Runner
// Triggered by pg_cron every Sunday 10:00 IST OR manually by admin
// Creates payout_requests for all eligible users, marks them auto/manual_review,
// and immediately processes the auto ones via Razorpay X.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function isoWeekTag(d = new Date()): string {
  // ISO week in IST
  const ist = new Date(d.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  const date = new Date(Date.UTC(ist.getFullYear(), ist.getMonth(), ist.getDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((+date - +yearStart) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  {
    const caller = await getCaller(req);
    if (!caller.internal && !caller.isAdmin) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
  }

  try {
    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE);
    const weekTag = isoWeekTag();

    const { data: settings } = await supabase.from("payout_settings").select("*").limit(1).single();
    const minAmount = Number(settings?.min_payout_amount ?? 1000);
    const threshold = Number(settings?.manual_review_threshold ?? 2);
    const autoEnabled = settings?.auto_payout_enabled ?? true;

    // Eligible users: KYC approved + bank approved + active wallet >= min + not blocked
    const { data: wallets } = await supabase.from("wallets").select("user_id, balance").gte("balance", minAmount);
    const created: string[] = [];
    const skipped: { user_id: string; reason: string }[] = [];

    for (const w of wallets ?? []) {
      // Skip if already has payout this week
      const { data: existing } = await supabase
        .from("payout_requests")
        .select("id")
        .eq("user_id", w.user_id)
        .eq("week_tag", weekTag)
        .maybeSingle();
      if (existing) { skipped.push({ user_id: w.user_id, reason: "already_paid_this_week" }); continue; }

      // Fraud block
      const { data: flag } = await supabase.from("fraud_flags").select("is_blocked").eq("user_id", w.user_id).maybeSingle();
      if (flag?.is_blocked) { skipped.push({ user_id: w.user_id, reason: "blocked" }); continue; }

      // KYC + Bank checks
      const { data: kyc } = await supabase.from("user_kyc").select("status").eq("user_id", w.user_id).maybeSingle();
      const { data: bank } = await supabase.from("user_bank_details").select("*").eq("user_id", w.user_id).maybeSingle();
      if (kyc?.status !== "approved") { skipped.push({ user_id: w.user_id, reason: "kyc_not_approved" }); continue; }
      if (!bank || bank.status !== "approved") { skipped.push({ user_id: w.user_id, reason: "bank_not_approved" }); continue; }

      // Count prior payouts (any status)
      const { count } = await supabase.from("payout_requests").select("*", { count: "exact", head: true }).eq("user_id", w.user_id);
      const priorCount = count ?? 0;
      const isAuto = autoEnabled && priorCount >= threshold;
      const status = isAuto ? "processing" : "manual_review";

      const { data: req, error } = await supabase.from("payout_requests").insert({
        user_id: w.user_id,
        amount: w.balance,
        status,
        is_auto: isAuto,
        payout_count_at_creation: priorCount,
        week_tag: weekTag,
        bank_name: bank.bank_name,
        account_number: bank.account_number,
        ifsc_code: bank.ifsc_code,
        upi_id: bank.upi_id,
        account_holder_name: bank.account_holder_name,
      }).select().single();
      if (error) { skipped.push({ user_id: w.user_id, reason: error.message }); continue; }

      await supabase.from("payout_logs").insert({
        payout_request_id: req.id, user_id: w.user_id, action: "created",
        to_status: status, details: { amount: w.balance, is_auto: isAuto, prior_count: priorCount },
      });
      created.push(req.id);

      // Deduct from wallet immediately (will refund once on failure).
      // Derived recalculation keeps balance = credited earnings - approved/paid payouts.
      await supabase.rpc("recalc_main_wallet", { p_user_id: w.user_id });


      // Auto-process via gateway
      if (isAuto) {
        try {
          await fetch(`${SUPABASE_URL}/functions/v1/execute-payout`, {
            method: "POST",
            headers: { "Authorization": `Bearer ${SERVICE_ROLE}`, "Content-Type": "application/json" },
            body: JSON.stringify({ payout_request_id: req.id }),
          });
        } catch (e) { console.error("auto execute failed", e); }
      }
    }

    return new Response(JSON.stringify({ week: weekTag, created: created.length, skipped }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
