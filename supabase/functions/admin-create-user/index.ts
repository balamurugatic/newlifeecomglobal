// Admin Create User — runs the SAME automation as self-signup.
// Creates auth user (auto-confirmed) → handle_new_user trigger fills profile/role/wallet
// → auto_place_member RPC places member in MLM tree
// → generates Welcome Letter + GST Invoice PDFs (stored in user-documents bucket)
// → sends branded welcome email + returns wa.me link with credentials.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { recordMemberNotification } from "../_shared/memberNotifications.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: any, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function genPassword(): string {
  // Friendly 10-char password: 3 letters + 4 digits + 3 letters
  const letters = "abcdefghjkmnpqrstuvwxyz";
  const Letters = "ABCDEFGHJKMNPQRSTUVWXYZ";
  const digits = "23456789";
  const pick = (s: string, n: number) =>
    Array.from({ length: n }, () => s[crypto.getRandomValues(new Uint32Array(1))[0] % s.length]).join("");
  return `${pick(Letters, 2)}${pick(letters, 3)}${pick(digits, 4)}!`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const body = await req.json();
    const {
      full_name,
      email,
      mobile,
      sponsor_id_input, // sponsor member_code (NL1000) OR mlm_members.id
      position = "auto", // 'left' | 'right' | 'auto'
      package: pkg = "Starter", // 'Starter' | 'Gold' | '4999' | '9999'
      package_id,
      password: providedPassword,
      send_email = true,
    } = body || {};

    if (!full_name || !email) return json({ error: "full_name and email are required" }, 400);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Caller must be admin
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing auth" }, 401);
    const { data: callerUser } = await supabase.auth.getUser(authHeader.replace("Bearer ", ""));
    if (!callerUser?.user) return json({ error: "Unauthorized" }, 401);
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: callerUser.user.id,
      _role: "admin",
    });
    if (!isAdmin) return json({ error: "Admin only" }, 403);

    // Resolve sponsor mlm_members.id
    let sponsorMemberId: string | null = null;
    if (sponsor_id_input) {
      const code = String(sponsor_id_input).trim().toUpperCase();
      const { data: byCode } = await supabase
        .from("mlm_members")
        .select("id")
        .eq("member_code", code)
        .maybeSingle();
      if (byCode) sponsorMemberId = byCode.id;
      else {
        const { data: byId } = await supabase
          .from("mlm_members")
          .select("id")
          .eq("id", sponsor_id_input)
          .maybeSingle();
        if (byId) sponsorMemberId = byId.id;
      }
      if (!sponsorMemberId) return json({ error: "Sponsor not found" }, 400);
    } else {
      return json({ error: "Sponsor is required" }, 400);
    }

    // Centralized duplicate check (mobile/email/pan/aadhaar policy)
    const { data: dupRes } = await supabase.rpc("check_registration_duplicates", {
      p_email: email,
      p_mobile: mobile,
      p_pan: null,
      p_aadhaar: null,
    });
    if (dupRes && (dupRes as any).ok === false) {
      const conflicts = ((dupRes as any).conflicts || []) as Array<{ field: string; message: string }>;
      const first = conflicts[0];
      const ua = req.headers.get("user-agent") || "";
      const ip = req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || "";
      await supabase.from("registration_audit_logs").insert({
        attempted_by: callerUser.user.id,
        ip_address: ip,
        user_agent: ua,
        duplicate_field: first?.field || "unknown",
        attempted_email: email,
        attempted_mobile: mobile,
        message: first?.message,
        metadata: { conflicts, source: "admin-create-user" },
      });
      return json({ error: first?.message || "Duplicate registration blocked" }, 409);
    }

    // Resolve Package Master selection. New admin UI sends package_id; pkg remains legacy fallback.
    let resolvedPackageId: string | null = null;
    let resolvedPackageName = String(pkg || "Starter");
    let resolvedPackageAmount = resolvedPackageName === "Gold" || resolvedPackageName === "9999" ? 9999 : 4999;
    if (package_id || pkg) {
      const queryValue = package_id || pkg;
      const query = supabase
        .from("packages")
        .select("id,name,invoice_amount,total_dp,total_pv,active")
        .eq(package_id ? "id" : "name", queryValue)
        .maybeSingle();
      const { data: packageRow } = await query;
      if (package_id && (!packageRow || !packageRow.active)) return json({ error: "Selected package is not active" }, 400);
      if (packageRow) {
        resolvedPackageId = packageRow.id;
        resolvedPackageName = packageRow.name;
        resolvedPackageAmount = Number(packageRow.invoice_amount || packageRow.total_dp) || resolvedPackageAmount;
      }
    }

    // Create auth user (auto-confirmed)

    const password = providedPassword || genPassword();
    const { data: created, error: cuErr } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name, mobile },
    });
    if (cuErr || !created.user) {
      return json({ error: cuErr?.message || "Failed to create user" }, 400);
    }
    const userId = created.user.id;

    // Update mobile on profile (handle_new_user trigger already inserted base row)
    await supabase.from("profiles").update({ full_name, mobile }).eq("user_id", userId);

    // Place in MLM tree using Package Master id when available so PV resolves consistently.
    const { data: memberId, error: placeErr } = await supabase.rpc("auto_place_member", {
      p_sponsor_id: sponsorMemberId,
      p_user_id: userId,
      p_package: resolvedPackageId || resolvedPackageName,
      p_preferred_position: position === "auto" ? null : position,
    });
    if (placeErr) {
      console.warn("auto_place_member failed:", placeErr.message);
    }

    // Mark approved
    await supabase
      .from("mlm_members")
      .update({ registration_status: "approved", status: "active" })
      .eq("user_id", userId);

    // Fetch back member_code
    const { data: m } = await supabase
      .from("mlm_members")
      .select("member_code, join_package")
      .eq("user_id", userId)
      .maybeSingle();

    // Generate Welcome Letter + GST Invoice PDFs (parallel, fire-and-forget OK)
    const docResults = await Promise.allSettled([
      supabase.functions.invoke("generate-user-document", {
        body: { user_id: userId, document_type: "welcome_letter" },
      }),
      supabase.functions.invoke("generate-user-document", {
        body: {
          user_id: userId,
          document_type: "gst_invoice",
          package_id: resolvedPackageId,
          package_name: resolvedPackageName,
          amount: resolvedPackageAmount,
        },
      }),
    ]);

    // Per-Member-ID notification email. Non-blocking: the member already exists,
    // so a delivery problem must never fail member creation.
    if (send_email && m?.member_code) {
      try {
        await recordMemberNotification(supabase, {
          memberCode: m.member_code,
          userId,
          memberName: full_name,
          email,
          mobile: mobile || "",
          sponsorId: sponsor_id_input,
          registrationDate: new Date().toISOString().slice(0, 10),
          status: "Active",
        });
      } catch (e) {
        console.warn("member notification failed:", e);
      }
    }

    // Log activity
    await supabase.from("admin_activity_logs").insert({
      admin_id: callerUser.user.id,
      target_user_id: userId,
      action: "admin_create_user",
      details: { sponsor: sponsor_id_input, position, package: resolvedPackageName, package_id: resolvedPackageId, member_code: m?.member_code },
    });

    // Build wa.me link with credentials
    const loginUrl = `${Deno.env.get("SUPABASE_URL")?.replace(".supabase.co", "")?.replace("https://", "") ? "https://newlifeecom.shop" : "https://newlifeecom.shop"}/login`;
    const waMsg =
      `🎉 Welcome to NEWLIFE GLOBAL!\n\n` +
      `Hi ${full_name},\nYour account is ready.\n\n` +
      `🆔 Member ID: ${m?.member_code || "Pending"}\n` +
      `📧 Email: ${email}\n` +
      `🔐 Password: ${password}\n` +
      `🌐 Login: ${loginUrl}\n\n` +
      `Sponsor: ${sponsor_id_input}\n` +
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
      docs: docResults.map((r) => r.status),
    });
  } catch (e: any) {
    console.error("admin-create-user error", e);
    return json({ error: e?.message || String(e) }, 500);
  }
});
