// Create a new MLM user by consuming an E-PIN.
// Allowed callers: Service Center owners (epin.assigned_to_center matches their center)
//                  OR regular users (epin.assigned_to_user = caller).
// Runs the same automation as admin-create-user:
//   create auth user -> profile/role/wallet trigger -> auto_place_member ->
//   mark E-PIN used -> generate Welcome Letter + GST Invoice -> send welcome email
//   -> return wa.me link with credentials.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: any, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const fail = (msg: string) => json({ error: msg }, 200);

function genPassword(): string {
  const L = "ABCDEFGHJKMNPQRSTUVWXYZ";
  const l = "abcdefghjkmnpqrstuvwxyz";
  const d = "23456789";
  const pick = (s: string, n: number) =>
    Array.from({ length: n }, () => s[Math.floor(Math.random() * s.length)]).join("");
  return `${pick(L, 2)}${pick(l, 3)}${pick(d, 4)}!`;
}

function pkgFromAmount(amount: number): string {
  if (amount >= 9999) return "9999";
  if (amount >= 4990) return "4999";
  return "2490";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const body = await req.json();
    const {
      pin_code,
      sponsor_id_input,
      position = "auto",
      full_name,
      email,
      mobile,
      password: providedPassword,
      terms_accepted,
    } = body || {};

    if (!terms_accepted) return json({ error: "Terms must be accepted" }, 400);
    if (!pin_code) return json({ error: "E-PIN is required" }, 400);
    if (!full_name || !email || !mobile) return json({ error: "Name, mobile and email are required" }, 400);
    if (!sponsor_id_input) return json({ error: "Sponsor ID is required" }, 400);

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Auth caller
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");
    if (!token) return json({ error: "Not authenticated" }, 401);
    const { data: callerUser } = await admin.auth.getUser(token);
    if (!callerUser?.user) return json({ error: "Unauthorized" }, 401);
    const callerId = callerUser.user.id;

    // Determine caller kind: service center or regular user
    const { data: center } = await admin
      .from("service_centers")
      .select("id, name, status")
      .eq("user_id", callerId)
      .maybeSingle();

    const kind: "center" | "user" = center && center.status === "active" ? "center" : "user";

    // Lookup E-PIN
    const code = String(pin_code).trim().toUpperCase();
    const { data: epin } = await admin
      .from("epins")
      .select("*")
      .eq("pin_code", code)
      .maybeSingle();
    if (!epin) return json({ error: "Invalid E-PIN" }, 404);
    if (epin.locked) return json({ error: "E-PIN is locked" }, 400);
    if (epin.status === "used" || epin.used_by_user) return json({ error: "E-PIN already used" }, 400);

    if (kind === "center") {
      if (epin.assigned_to_center !== center!.id)
        return json({ error: "E-PIN is not assigned to your center" }, 403);
    } else {
      if (epin.assigned_to_user !== callerId)
        return json({ error: "E-PIN is not assigned to your account" }, 403);
    }

    // Resolve sponsor
    const sCode = String(sponsor_id_input).trim().toUpperCase();
    const { data: sp } = await admin
      .from("mlm_members")
      .select("id, member_code")
      .eq("member_code", sCode)
      .maybeSingle();
    if (!sp) return json({ error: "Sponsor not found" }, 400);

    const pkg = pkgFromAmount(Number(epin.package_amount) || 0);
    const password = providedPassword || genPassword();

    // Create auth user (auto-confirmed)
    const { data: created, error: cuErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name, mobile },
    });
    if (cuErr || !created.user) return json({ error: cuErr?.message || "Failed to create user" }, 400);
    const userId = created.user.id;

    await admin.from("profiles").update({ full_name, mobile }).eq("user_id", userId);

    // Place in MLM tree
    const { error: placeErr } = await admin.rpc("auto_place_member", {
      p_sponsor_id: sp.id,
      p_user_id: userId,
      p_package: pkg,
      p_preferred_position: position === "auto" ? null : position,
    });
    if (placeErr) console.warn("auto_place_member:", placeErr.message);

    await admin
      .from("mlm_members")
      .update({ registration_status: "approved", status: "active" })
      .eq("user_id", userId);

    // Consume E-PIN
    await admin
      .from("epins")
      .update({ status: "used", used_by_user: userId, used_at: new Date().toISOString() })
      .eq("id", epin.id);

    await admin.from("epin_transaction_log").insert({
      epin_id: epin.id,
      action: "used",
      from_entity: kind === "center" ? `Center: ${center!.name}` : `User: ${callerId}`,
      to_entity: `New User: ${email}`,
      performed_by: callerId,
      notes: `E-PIN ${epin.pin_code} consumed to create user ${full_name} (${email})`,
    });

    const { data: m } = await admin
      .from("mlm_members")
      .select("member_code")
      .eq("user_id", userId)
      .maybeSingle();

    // Documents + welcome email (non-blocking)
    await Promise.allSettled([
      admin.functions.invoke("generate-user-document", {
        body: { user_id: userId, document_type: "welcome_letter" },
      }),
      admin.functions.invoke("generate-user-document", {
        body: {
          user_id: userId,
          document_type: "gst_invoice",
          package_name: pkg,
          amount: Number(epin.package_amount) || 0,
        },
      }),
      admin.functions.invoke("send-welcome-email", {
        body: {
          user_id: userId,
          email,
          full_name,
          member_code: m?.member_code,
          password,
          sponsor_id: sCode,
        },
      }),
    ]);

    // wa.me link with credentials
    const loginUrl = "https://newlifeecom.shop/login";
    const waMsg =
      `🎉 Welcome to NEWLIFE GLOBAL!\n\n` +
      `Hi ${full_name},\nYour account is ready.\n\n` +
      `🆔 Member ID: ${m?.member_code || "Pending"}\n` +
      `📧 Email: ${email}\n` +
      `🔐 Password: ${password}\n` +
      `🌐 Login: ${loginUrl}\n\n` +
      `Sponsor: ${sCode}\n` +
      `"Your Growth Is Our Mission"`;
    const cleanMobile = (mobile || "").replace(/\D/g, "");
    const waLink = cleanMobile
      ? `https://wa.me/${cleanMobile.length === 10 ? "91" + cleanMobile : cleanMobile}?text=${encodeURIComponent(waMsg)}`
      : `https://wa.me/?text=${encodeURIComponent(waMsg)}`;

    return json({
      success: true,
      user_id: userId,
      member_code: m?.member_code,
      password,
      wa_link: waLink,
      package: pkg,
      amount: Number(epin.package_amount) || 0,
    });
  } catch (e: any) {
    console.error("epin-create-user", e);
    return json({ error: e?.message || String(e) }, 500);
  }
});
