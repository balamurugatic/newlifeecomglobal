import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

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

interface CartItem {
  id?: string | null;
  name: string;
  image?: string | null;
  price: number;
  quantity: number;
}

interface Payload {
  items: CartItem[];
  shipping: {
    name: string;
    email?: string;
    mobile: string;
    address: string;
    address2?: string;
    city: string;
    state: string;
    pincode: string;
    country?: string;
  };
  shipping_charge?: number;
  notes?: string;
  repurchase_amount?: number;
  affiliate_ref?: string | null;
  payment_method?: "online" | "cod";
}

const isUuid = (v: unknown): v is string =>
  typeof v === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const keyId = Deno.env.get("RAZORPAY_KEY_ID");
    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
    if (!keyId || !keySecret) {
      console.error("Missing Razorpay keys");
      return json({ error: "Payment gateway not configured. Please contact support." }, 500);
    }

    let body: Payload;
    try {
      body = (await req.json()) as Payload;
    } catch {
      return json({ error: "Invalid request body" }, 400);
    }

    if (!body?.items?.length) return json({ error: "Cart is empty" }, 400);
    const s = body.shipping;
    if (!s?.name || !s?.mobile || !s?.address || !s?.city || !s?.state || !s?.pincode) {
      return json({ error: "All shipping fields are required" }, 400);
    }
    if (!/^[6-9]\d{9}$/.test(s.mobile)) {
      return json({ error: "Invalid mobile number" }, 400);
    }
    if (!/^\d{6}$/.test(s.pincode)) {
      return json({ error: "Invalid pincode" }, 400);
    }

    const paymentMethod: "online" | "cod" = body.payment_method === "cod" ? "cod" : "online";



    // Optional auth
    let userId: string | null = null;
    const auth = req.headers.get("Authorization");
    if (auth && auth.toLowerCase().startsWith("bearer ")) {
      try {
        const supa = createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_ANON_KEY")!,
          { global: { headers: { Authorization: auth } } },
        );
        const { data } = await supa.auth.getUser();
        userId = data.user?.id ?? null;
      } catch (e) {
        console.warn("Auth lookup failed (continuing as guest):", e);
      }
    }

    // Server-side pricing: never trust client-supplied prices
    const priceAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    if (body.items.length > 100) return json({ error: "Too many items" }, 400);
    for (const i of body.items) {
      const q = Number(i.quantity);
      if (!isUuid(i.id) || !Number.isInteger(q) || q < 1 || q > 1000) {
        return json({ error: "Invalid cart item" }, 400);
      }
    }
    const ids = [...new Set(body.items.map((i) => i.id as string))];
    const { data: prods, error: prodErr } = await priceAdmin
      .from("products")
      .select("id, name, image_url, price, discount_price, customer_price, distributor_price, active")
      .in("id", ids);
    if (prodErr) return json({ error: "Could not load products" }, 500);
    let isDistributor = false;
    if (userId) {
      const { data: m } = await priceAdmin.from("mlm_members").select("status")
        .eq("user_id", userId).eq("status", "active").maybeSingle();
      isDistributor = !!m;
    }
    const byId = new Map((prods ?? []).map((p: any) => [p.id, p]));
    for (const i of body.items) {
      const p: any = byId.get(i.id as string);
      if (!p || p.active === false) return json({ error: "A product in your cart is unavailable" }, 400);
      const customer = Number(p.customer_price) > 0 ? Number(p.customer_price) : Number(p.discount_price || p.price);
      const unit = isDistributor && Number(p.distributor_price) > 0 ? Number(p.distributor_price) : customer;
      if (!isFinite(unit) || unit <= 0) return json({ error: "Invalid product price" }, 400);
      i.price = unit;
      i.name = p.name;
      i.quantity = Number(i.quantity);
    }

    const subtotal = Math.round(body.items.reduce(
      (sum, i) => sum + Number(i.price) * Number(i.quantity),
      0,
    ) * 100) / 100;
    const shipping_charge = Math.min(Math.max(Number(body.shipping_charge ?? 0) || 0, 0), 500);
    const total = subtotal + shipping_charge;
    if (!isFinite(total) || total <= 0) return json({ error: "Invalid order total" }, 400);

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Resolve affiliate ref (member_code) → affiliate_user_id (cannot equal buyer)
    let affiliateUserId: string | null = null;
    let affiliateCode: string | null = null;
    const ref = (body.affiliate_ref || "").trim();
    if (ref) {
      const { data: aff } = await admin
        .from("mlm_members")
        .select("user_id, member_code, status")
        .eq("member_code", ref)
        .maybeSingle();
      if (aff && aff.status === "active" && aff.user_id && aff.user_id !== userId) {
        affiliateUserId = aff.user_id;
        affiliateCode = aff.member_code;
      }
    }

    // Validate & cap repurchase_amount
    let repurchaseAmount = Math.max(0, Number(body.repurchase_amount || 0));
    if (repurchaseAmount > 0) {
      if (!userId) return json({ error: "Login required to use Repurchase Wallet" }, 401);
      const { data: w } = await admin
        .from("repurchase_wallets")
        .select("balance")
        .eq("user_id", userId)
        .maybeSingle();
      const bal = Number(w?.balance || 0);
      repurchaseAmount = Math.min(repurchaseAmount, bal, total);
      repurchaseAmount = Math.round(repurchaseAmount * 100) / 100;
    }
    const razorpayAmount = Math.round((total - repurchaseAmount) * 100) / 100;

    const { data: order, error: orderErr } = await admin
      .from("orders")
      .insert({
        user_id: userId,
        guest_name: userId ? null : s.name,
        guest_email: userId ? null : s.email ?? null,
        guest_mobile: userId ? null : s.mobile,
        shipping_address: s.address,
        shipping_address_line2: s.address2 ?? null,
        shipping_city: s.city,
        shipping_state: s.state,
        shipping_pincode: s.pincode,
        shipping_country: s.country || "India",
        payment_method: paymentMethod,
        subtotal,
        shipping_charge,
        total,
        repurchase_used: 0,
        razorpay_amount: razorpayAmount,
        notes: body.notes ?? null,
        affiliate_user_id: affiliateUserId,
        affiliate_member_code: affiliateCode,
        status_history: [{
          at: new Date().toISOString(),
          status: "pending",
          by: "system",
          note: "Order created",
        }],
      })
      .select()
      .single();
    if (orderErr) {
      console.error("Order insert error:", orderErr);
      return json({ error: `Could not create order: ${orderErr.message}` }, 500);
    }

    const itemRows = body.items.map((i) => ({
      order_id: order.id,
      product_id: isUuid(i.id) ? i.id : null,
      product_name: i.name,
      product_image: i.image ?? null,
      unit_price: Number(i.price),
      quantity: Number(i.quantity),
      line_total: Number(i.price) * Number(i.quantity),
    }));
    const { error: itemsErr } = await admin.from("order_items").insert(itemRows);
    if (itemsErr) {
      console.error("Order items insert error:", itemsErr);
      return json({ error: `Could not save order items: ${itemsErr.message}` }, 500);
    }

    // Apply repurchase wallet deduction now (guarded)
    if (repurchaseAmount > 0 && userId) {
      const { error: rpErr } = await admin.rpc("apply_repurchase_to_order", {
        p_order_id: order.id, p_amount: repurchaseAmount,
      });
      if (rpErr) {
        console.error("Repurchase apply failed:", rpErr);
        await admin.from("orders").update({ payment_status: "failed", order_status: "cancelled" }).eq("id", order.id);
        return json({ error: rpErr.message || "Repurchase wallet deduction failed" }, 400);
      }
      await admin.from("orders").update({ repurchase_used: repurchaseAmount }).eq("id", order.id);
    }

    // If fully covered by wallet, mark paid and return success without Razorpay
    if (razorpayAmount <= 0) {
      await admin.from("orders").update({
        payment_status: "paid",
        order_status: "confirmed",
      }).eq("id", order.id);

      // credit affiliate commission for wallet-only orders too
      if (affiliateUserId) {
        try { await admin.rpc("credit_order_affiliate", { p_order_id: order.id }); } catch (e) { console.error(e); }
      }

      return json({
        order_id: order.id,
        order_number: order.order_number,
        wallet_only: true,
        repurchase_used: repurchaseAmount,
      });
    }

    // COD path: skip Razorpay, leave payment pending
    if (paymentMethod === "cod") {
      await admin.from("orders").update({
        order_status: "pending",
        payment_status: "pending",
      }).eq("id", order.id);
      return json({
        order_id: order.id,
        order_number: order.order_number,
        cod: true,
        amount: razorpayAmount,
      });
    }


    // Razorpay receipt must be <= 40 chars
    const receipt = String(order.order_number).slice(0, 40);
    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Basic " + btoa(`${keyId}:${keySecret}`),
      },
      body: JSON.stringify({
        amount: Math.round(razorpayAmount * 100),
        currency: "INR",
        receipt,
        notes: { order_id: order.id, order_number: order.order_number },
      }),
    });
    const rzpData = await rzpRes.json().catch(() => ({}));
    if (!rzpRes.ok) {
      const msg = rzpData?.error?.description || rzpData?.error?.reason || "Razorpay order creation failed";
      console.error("Razorpay error:", rzpRes.status, rzpData);
      await admin.from("orders").update({ payment_status: "failed" }).eq("id", order.id);
      return json({ error: msg }, 502);
    }

    await admin.from("orders").update({ razorpay_order_id: rzpData.id }).eq("id", order.id);

    return json({
      order_id: order.id,
      order_number: order.order_number,
      razorpay_order_id: rzpData.id,
      amount: rzpData.amount,
      currency: rzpData.currency,
      key_id: keyId,
      repurchase_used: repurchaseAmount,
    });
  } catch (e: any) {
    console.error("Unhandled error:", e);
    return json({ error: e?.message || "Internal error" }, 500);
  }
});
