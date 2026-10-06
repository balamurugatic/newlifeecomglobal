import { getCaller } from "../_shared/caller.ts";
// Execute single payout via Razorpay X (or stub)
// Called either by process-weekly-payouts (auto) or by admin approval action
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RZP_KEY = Deno.env.get("RAZORPAY_KEY_ID");
const RZP_SECRET = Deno.env.get("RAZORPAY_KEY_SECRET");
const RZP_ACCOUNT = Deno.env.get("RAZORPAYX_ACCOUNT_NUMBER");

async function rzpFetch(path: string, body: any) {
  const auth = btoa(`${RZP_KEY}:${RZP_SECRET}`);
  const r = await fetch(`https://api.razorpay.com${path}`, {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await r.json();
  return { ok: r.ok, status: r.status, data };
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
    const { payout_request_id } = await req.json();
    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE);

    const { data: pr, error } = await supabase.from("payout_requests").select("*").eq("id", payout_request_id).single();
    if (error || !pr) throw new Error("Payout request not found");

    if (!["processing", "manual_review", "pending"].includes(pr.status)) {
      return new Response(JSON.stringify({ error: `Cannot execute payout in status: ${pr.status}` }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Mark processing
    await supabase.from("payout_requests").update({ status: "processing", processed_at: new Date().toISOString() }).eq("id", pr.id);
    await supabase.from("payout_logs").insert({ payout_request_id: pr.id, user_id: pr.user_id, action: "status_change", from_status: pr.status, to_status: "processing" });

    let txnId: string | null = null;
    let payoutId: string | null = null;
    let success = false;
    let failureReason: string | null = null;

    if (RZP_KEY && RZP_SECRET && RZP_ACCOUNT) {
      try {
        // 1. Create contact (reference_id max 40 chars)
        const contact = await rzpFetch("/v1/contacts", {
          name: pr.account_holder_name || "Distributor",
          type: "vendor",
          reference_id: `u_${String(pr.user_id).replace(/-/g, "").slice(0, 32)}`,
        });

        if (!contact.ok) throw new Error("contact: " + JSON.stringify(contact.data));

        // 2. Create fund account (UPI preferred, else bank)
        let fa;
        if (pr.upi_id) {
          fa = await rzpFetch("/v1/fund_accounts", {
            contact_id: contact.data.id, account_type: "vpa",
            vpa: { address: pr.upi_id },
          });
        } else {
          fa = await rzpFetch("/v1/fund_accounts", {
            contact_id: contact.data.id, account_type: "bank_account",
            bank_account: { name: pr.account_holder_name, ifsc: pr.ifsc_code, account_number: pr.account_number },
          });
        }
        if (!fa.ok) throw new Error("fund_account: " + JSON.stringify(fa.data));

        // 3. Create payout
        const po = await rzpFetch("/v1/payouts", {
          account_number: RZP_ACCOUNT,
          fund_account_id: fa.data.id,
          amount: Math.round(Number(pr.amount) * 100),
          currency: "INR",
          mode: pr.upi_id ? "UPI" : "IMPS",
          purpose: "payout",
          queue_if_low_balance: true,
          reference_id: `po_${String(pr.id).replace(/-/g, "").slice(0, 32)}`,
          narration: "NEWLIFE Weekly Payout",
        });
        if (!po.ok) throw new Error("payout: " + JSON.stringify(po.data));

        payoutId = po.data.id;
        txnId = po.data.utr || po.data.id;
        success = ["processed", "queued", "pending", "processing"].includes(po.data.status);
        if (po.data.status === "rejected" || po.data.status === "failed" || po.data.status === "reversed") {
          success = false;
          failureReason = po.data.failure_reason || po.data.status;
        }

        await supabase.from("payout_logs").insert({
          payout_request_id: pr.id, user_id: pr.user_id, action: "gateway_response",
          details: { contact: contact.data.id, fund_account: fa.data.id, payout: po.data },
        });
      } catch (gatewayErr: any) {
        success = false;
        failureReason = gatewayErr.message;
        await supabase.from("payout_logs").insert({
          payout_request_id: pr.id, user_id: pr.user_id, action: "gateway_response",
          details: { error: gatewayErr.message },
        });
      }
    } else {
      // Stub mode
      success = true;
      txnId = `STUB-${Date.now()}`;
      payoutId = `stub_${pr.id}`;
    }

    if (success) {
      await supabase.from("payout_requests").update({
        status: "paid", paid_at: new Date().toISOString(),
        transaction_id: txnId, razorpay_payout_id: payoutId,
      }).eq("id", pr.id);
      await supabase.from("payout_logs").insert({
        payout_request_id: pr.id, user_id: pr.user_id, action: "status_change",
        from_status: "processing", to_status: "paid",
      });

      // Generate PDF receipt + send notifications
      try {
        await fetch(`${SUPABASE_URL}/functions/v1/generate-payout-receipt`, {
          method: "POST",
          headers: { Authorization: `Bearer ${SERVICE_ROLE}`, "Content-Type": "application/json" },
          body: JSON.stringify({ payout_request_id: pr.id }),
        });
      } catch (e) { console.error("receipt gen failed", e); }

      try {
        await fetch(`${SUPABASE_URL}/functions/v1/send-payout-notification`, {
          method: "POST",
          headers: { Authorization: `Bearer ${SERVICE_ROLE}`, "Content-Type": "application/json" },
          body: JSON.stringify({ payout_request_id: pr.id, event: "success" }),
        });
      } catch (e) { console.error("notify failed", e); }
    } else {
      // Refund wallet — exactly once per payout request
      const { data: fresh } = await supabase
        .from("payout_requests")
        .select("wallet_refunded")
        .eq("id", pr.id)
        .single();

      let refunded = 0;
      if (!fresh?.wallet_refunded) {
        const { error: markErr } = await supabase
          .from("payout_requests")
          .update({ wallet_refunded: true })
          .eq("id", pr.id)
          .eq("wallet_refunded", false);
        if (!markErr) {
          const { data: wallet } = await supabase.from("wallets").select("*").eq("user_id", pr.user_id).single();
          if (wallet) {
            await supabase.from("wallets").update({
              balance: Number(wallet.balance) + Number(pr.amount),
              total_withdrawn: Math.max(0, Number(wallet.total_withdrawn) - Number(pr.amount)),
              updated_at: new Date().toISOString(),
            }).eq("user_id", pr.user_id);
            refunded = Number(pr.amount);
          }
        }
      }

      await supabase.from("payout_requests").update({
        status: "failed", failure_reason: failureReason,
      }).eq("id", pr.id);
      await supabase.from("payout_logs").insert({
        payout_request_id: pr.id, user_id: pr.user_id, action: "status_change",
        from_status: "processing", to_status: "failed", details: { reason: failureReason, refunded },
      });

      // Re-derive wallet from actual credited earnings so no drift can accumulate
      await supabase.rpc("recalc_main_wallet", { p_user_id: pr.user_id });


      try {
        await fetch(`${SUPABASE_URL}/functions/v1/send-payout-notification`, {
          method: "POST",
          headers: { Authorization: `Bearer ${SERVICE_ROLE}`, "Content-Type": "application/json" },
          body: JSON.stringify({ payout_request_id: pr.id, event: "failed" }),
        });
      } catch {}
    }

    return new Response(JSON.stringify({ success, transaction_id: txnId, failure_reason: failureReason }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
