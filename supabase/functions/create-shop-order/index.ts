import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface CartItem {
  id?: string;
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
    city: string;
    state: string;
    pincode: string;
  };
  shipping_charge?: number;
  notes?: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const keyId = Deno.env.get("RAZORPAY_KEY_ID");
    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
    if (!keyId || !keySecret) throw new Error("Razorpay keys not configured");

    const body = (await req.json()) as Payload;
    if (!body.items?.length) throw new Error("Cart is empty");
    if (!body.shipping?.name || !body.shipping?.mobile || !body.shipping?.address) {
      throw new Error("Shipping details required");
    }

    // Optional auth
    let userId: string | null = null;
    const auth = req.headers.get("Authorization");
    if (auth) {
      const supa = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
        global: { headers: { Authorization: auth } },
      });
      const { data } = await supa.auth.getUser();
      userId = data.user?.id ?? null;
    }

    const subtotal = body.items.reduce((s, i) => s + Number(i.price) * Number(i.quantity), 0);
    const shipping_charge = Number(body.shipping_charge ?? 0);
    const total = subtotal + shipping_charge;
    if (total <= 0) throw new Error("Invalid total");

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Insert order
    const { data: order, error: orderErr } = await admin
      .from("orders")
      .insert({
        user_id: userId,
        guest_name: userId ? null : body.shipping.name,
        guest_email: userId ? null : body.shipping.email ?? null,
        guest_mobile: userId ? null : body.shipping.mobile,
        shipping_address: body.shipping.address,
        shipping_city: body.shipping.city,
        shipping_state: body.shipping.state,
        shipping_pincode: body.shipping.pincode,
        subtotal,
        shipping_charge,
        total,
        notes: body.notes ?? null,
      })
      .select()
      .single();
    if (orderErr) throw orderErr;

    const itemRows = body.items.map((i) => ({
      order_id: order.id,
      product_id: i.id ?? null,
      product_name: i.name,
      product_image: i.image ?? null,
      unit_price: Number(i.price),
      quantity: Number(i.quantity),
      line_total: Number(i.price) * Number(i.quantity),
    }));
    const { error: itemsErr } = await admin.from("order_items").insert(itemRows);
    if (itemsErr) throw itemsErr;

    // Create Razorpay order
    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Basic " + btoa(`${keyId}:${keySecret}`),
      },
      body: JSON.stringify({
        amount: Math.round(total * 100),
        currency: "INR",
        receipt: order.order_number,
        notes: { order_id: order.id, order_number: order.order_number },
      }),
    });
    const rzpData = await rzpRes.json();
    if (!rzpRes.ok) throw new Error(rzpData?.error?.description || "Razorpay error");

    await admin.from("orders").update({ razorpay_order_id: rzpData.id }).eq("id", order.id);

    return new Response(
      JSON.stringify({
        order_id: order.id,
        order_number: order.order_number,
        razorpay_order_id: rzpData.id,
        amount: rzpData.amount,
        currency: rzpData.currency,
        key_id: keyId,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e.message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
