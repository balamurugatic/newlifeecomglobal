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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const body = await req.json();
    const {
      pin_code,
      sponsor_id_input,
      position = "auto",
      package_id,
      full_name,
      email,
      mobile,
      password: providedPassword,
      terms_accepted,
    } = body || {};

    if (!terms_accepted) return fail("Terms must be accepted");
    if (!pin_code) return fail("E-PIN is required");
    if (!full_name || !email || !mobile) return fail("Name, mobile and email are required");
    if (!sponsor_id_input) return fail("Sponsor ID is required");

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Auth caller
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");
    if (!token) return fail("Not authenticated");
    const { data: callerUser } = await admin.auth.getUser(token);
    if (!callerUser?.user) return fail("Unauthorized");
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
    if (!epin) return fail("Invalid E-PIN");
    if (epin.locked) return fail("E-PIN is locked");
    if (epin.status === "used" || epin.used_by_user) return fail("E-PIN already used");

    if (kind === "center") {
      if (epin.assigned_to_center !== center!.id)
        return fail("E-PIN is not assigned to your center");
    } else {
      if (epin.assigned_to_user !== callerId)
        return fail("E-PIN is not assigned to your account");
    }

    // Resolve sponsor
    const sCode = String(sponsor_id_input).trim().toUpperCase();
    const { data: sp } = await admin
      .from("mlm_members")
      .select("id, member_code")
      .eq("member_code", sCode)
      .maybeSingle();
    if (!sp) return fail("Sponsor not found");

    // Centralized duplicate check (mobile/email/pan/aadhaar policy)
    const { data: dupRes } = await admin.rpc("check_registration_duplicates", {
      p_email: email,
      p_mobile: mobile,
      p_pan: null,
      p_aadhaar: null,
    });
    if (dupRes && (dupRes as any).ok === false) {
      const conflicts = ((dupRes as any).conflicts || []) as Array<{ field: string; message: string }>;
      const first = conflicts[0];
      // audit
      const ua = req.headers.get("user-agent") || "";
      const ip = req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || "";
      await admin.from("registration_audit_logs").insert({
        attempted_by: callerId,
        ip_address: ip,
        user_agent: ua,
        duplicate_field: first?.field || "unknown",
        attempted_email: email,
        attempted_mobile: mobile,
        message: first?.message,
        metadata: { conflicts, source: kind },
      });
      return fail(first?.message || "Duplicate registration blocked");
    }


    // Resolve unified package and strictly enforce: selected package PV = E-PIN PV.
    let pkgName: string;
    let pkgAmount: number;
    let resolvedPackageId: string;
    if (!package_id) return fail("Package selection is required");

    const { data: pk } = await admin
      .from("packages")
      .select("id,name,invoice_amount,total_dp,total_pv,active")
      .eq("id", package_id)
      .maybeSingle();
    if (!pk || !pk.active) return fail("Selected package is not active");

    const epinPv = Number(epin.package_pv || 0);
    const selectedPv = Number(pk.total_pv || 0);
    if (!epinPv) return fail("This E-PIN is not linked to a Package Master PV. Please generate a new Package Master PIN.");
    if (selectedPv !== epinPv) return fail(`Package PV mismatch. Select a ${epinPv.toLocaleString("en-IN")} PV package for this E-PIN.`);
    if (epin.package_id && epin.package_id !== pk.id) return fail("Selected package does not match this E-PIN package.");

    pkgName = pk.name;
    pkgAmount = Number(pk.invoice_amount || pk.total_dp) || Number(epin.package_amount) || 0;
    resolvedPackageId = pk.id;
    const password = providedPassword || genPassword();

    // Create auth user (auto-confirmed)
    const { data: created, error: cuErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name, mobile },
    });
    if (cuErr || !created.user) return fail(cuErr?.message || "Failed to create user");
    const userId = created.user.id;

    await admin.from("profiles").update({ full_name, mobile }).eq("user_id", userId);

    // Place in MLM tree — pass unified package id when available so PV resolves via packages.total_pv
    const { error: placeErr } = await admin.rpc("auto_place_member", {
      p_sponsor_id: sp.id,
      p_user_id: userId,
      p_package: resolvedPackageId || pkgName,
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

    // Credit commission to service center wallet (only when used by a center)
    if (kind === "center") {
      const { data: mcRow } = await admin
        .from("mlm_members").select("member_code").eq("user_id", userId).maybeSingle();
      await admin.rpc("credit_service_center_commission", {
        p_center_id: center!.id,
        p_epin_id: epin.id,
        p_user_id: userId,
        p_user_name: full_name,
        p_member_code: mcRow?.member_code || null,
        p_package: pkgName,
      });
    }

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
          package_id: resolvedPackageId,
          package_name: pkgName,
          amount: pkgAmount,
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
      package: pkgName,
      amount: pkgAmount,
    });
  } catch (e: any) {
    console.error("epin-create-user", e);
    return json({ error: e?.message || String(e) }, 500);
  }
});
