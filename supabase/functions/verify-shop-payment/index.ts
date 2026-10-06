import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { createHmac } from "node:crypto";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
    if (!keySecret) return json({ error: "Payment gateway not configured" }, 500);

    const { order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      await req.json();
    if (!order_id || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return json({ error: "Missing payment fields" }, 400);
    }

    const expected = createHmac("sha256", keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Bind the signed gateway order to the database order being updated
    const { data: existing } = await admin
      .from("orders")
      .select("id, razorpay_order_id, payment_status")
      .eq("id", order_id)
      .maybeSingle();
    if (!existing || !existing.razorpay_order_id || existing.razorpay_order_id !== razorpay_order_id) {
      return json({ error: "Order does not match payment" }, 400);
    }
    if (existing.payment_status === "paid") {
      return json({ error: "Order already paid" }, 409);
    }

    if (expected !== razorpay_signature) {
      await admin
        .from("orders")
        .update({ payment_status: "failed", razorpay_payment_id, razorpay_signature })
        .eq("id", order_id)
        .eq("razorpay_order_id", razorpay_order_id)
        .neq("payment_status", "paid");
      return json({ error: "Signature verification failed" }, 400);
    }

    const { data, error } = await admin
      .from("orders")
      .update({
        payment_status: "paid",
        order_status: "confirmed",
        razorpay_payment_id,
        razorpay_signature,
      })
      .eq("id", order_id)
      .eq("razorpay_order_id", razorpay_order_id)
      .neq("payment_status", "paid")
      .select()
      .single();
    if (error) {
      console.error("Order update error:", error);
      return json({ error: error.message }, 500);
    }

    // Credit PV — route repurchase orders to repurchase binary, others to joining binary
    try {
      const fn = data?.is_repurchase ? "credit_order_repurchase_pv" : "credit_order_pv";
      const { data: pvResult, error: pvErr } = await admin.rpc(fn, { p_order_id: order_id });
      if (pvErr) console.error(`${fn} error:`, pvErr);
      else console.log(`${fn}:`, pvResult);
    } catch (e) {
      console.error("PV credit exception:", e);
    }

    // Credit per-product affiliate commission (if applicable)
    try {
      const { data: affRes, error: affErr } = await admin.rpc("credit_order_affiliate", { p_order_id: order_id });
      if (affErr) console.error("credit_order_affiliate error:", affErr);
      else console.log("credit_order_affiliate:", affRes);
    } catch (e) {
      console.error("Affiliate credit exception:", e);
    }




    return json({ success: true, order: data });
  } catch (e: any) {
    console.error("Unhandled verify error:", e);
    return json({ error: e?.message || "Internal error" }, 500);
  }
});
