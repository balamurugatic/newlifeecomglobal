// Admin Create User — runs the SAME automation as self-signup.
// Creates auth user (auto-confirmed) → handle_new_user trigger fills profile/role/wallet
// → auto_place_member RPC places member in MLM tree
// → generates Welcome Letter + GST Invoice PDFs (stored in user-documents bucket)
// → sends branded welcome email, then separate temporary credentials,
// → and returns free wa.me links for both messages.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import {
  buildMemberWhatsAppLink,
  DEFAULT_SETTINGS,
  recordMemberNotification,
} from "../_shared/memberNotifications.ts";
import { recordMemberCredentialsNotification } from "../_shared/credentialNotifications.ts";
import { withPlacementRetry } from "../_shared/placementRetry.ts";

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
    const { data: dupRes, error: duplicateCheckError } = await supabase.rpc("check_registration_duplicates", {
      p_email: email,
      p_mobile: mobile,
      p_pan: null,
      p_aadhaar: null,
    });
    if (duplicateCheckError) {
      console.error("Registration duplicate check failed", duplicateCheckError.message);
      return json({ error: "Registration policy check is temporarily unavailable. Please try again." }, 503);
    }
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
      app_metadata: { must_change_password: true },
    });
    if (cuErr || !created.user) {
      return json({ error: cuErr?.message || "Failed to create user" }, 400);
    }
    const userId = created.user.id;

    // Update mobile on profile (handle_new_user trigger already inserted base row)
    const { error: profileError } = await supabase.from("profiles").update({ full_name, mobile }).eq("user_id", userId);
    if (profileError) {
      console.error("New member profile update failed", profileError.message);
      await supabase.auth.admin.deleteUser(userId);
      return json({ error: "Member profile could not be completed. No member was placed." }, 500);
    }

    // Place in MLM tree using Package Master id when available so PV resolves consistently.
    const { data: memberId, error: placeErr } = await withPlacementRetry(() => supabase.rpc("auto_place_member", {
      p_sponsor_id: sponsorMemberId,
      p_user_id: userId,
      p_package: resolvedPackageId || resolvedPackageName,
      p_preferred_position: position === "auto" ? null : position,
    }));
    if (placeErr || !memberId) {
      console.error("auto_place_member failed:", placeErr?.message || "No member ID returned");
      const { data: placedMember } = await supabase
        .from("mlm_members")
        .select("id")
        .eq("user_id", userId)
        .maybeSingle();
      if (!placedMember?.id) {
        return json({ error: "Member placement did not complete. The account was not activated; review it before retrying." }, 500);
      }
    }

    // Mark approved
    const { error: activationError } = await supabase
      .from("mlm_members")
      .update({ registration_status: "approved", status: "active" })
      .eq("user_id", userId);
    if (activationError) {
      console.error("New member activation failed", activationError.message);
      return json({ error: "Member was placed but could not be activated. Review the member record before retrying." }, 500);
    }

    // Fetch back member_code
    const { data: m, error: memberReadError } = await supabase
      .from("mlm_members")
      .select("member_code, join_package")
      .eq("user_id", userId)
      .maybeSingle();
    if (memberReadError || !m?.member_code) {
      console.error("New member verification failed", memberReadError?.message || "No member code");
      return json({ error: "Member creation could not be verified. Review the member record before retrying." }, 500);
    }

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

    const notificationInput = {
      memberCode: m?.member_code || "Pending",
      userId,
      memberName: full_name,
      email,
      mobile: mobile || "",
      sponsorId: sponsor_id_input,
      registrationDate: new Date().toISOString().slice(0, 10),
      status: "Active",
    };
    let notificationWaLink: string | null = null;
    let credentialsWaLink: string | null = null;

    // Welcome first, then the separate credentials message. Both are
    // non-blocking and have independent per-Member-ID duplicate protection.
    if (send_email && m?.member_code) {
      try {
        const notification = await recordMemberNotification(supabase, notificationInput);
        notificationWaLink = notification.waLink;
        const credentials = await recordMemberCredentialsNotification(supabase, notificationInput, password);
        credentialsWaLink = credentials.waLink;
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

    // Free wa.me receipt with the official welcome message and no credentials.
    const waLink = notificationWaLink || buildMemberWhatsAppLink(
      notificationInput,
      DEFAULT_SETTINGS.whatsapp_template,
    );

    return json({
      success: true,
      user_id: userId,
      member_code: m?.member_code,
      password,
      wa_link: waLink,
      credentials_wa_link: credentialsWaLink,
      docs: docResults.map((r) => r.status),
    });
  } catch (e: any) {
    console.error("admin-create-user error", e);
    return json({ error: e?.message || String(e) }, 500);
  }
});
