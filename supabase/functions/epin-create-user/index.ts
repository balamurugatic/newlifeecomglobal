// Create a new MLM user by consuming an E-PIN.
// Allowed callers: Service Center owners (epin.assigned_to_center matches their center)
//                  OR regular users (epin.assigned_to_user = caller).
// Runs the same automation as admin-create-user:
//   create auth user -> profile/role/wallet trigger -> auto_place_member ->
//   mark E-PIN used -> generate Welcome Letter + GST Invoice -> send welcome email
//   -> return free wa.me links for the welcome and separate credentials.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";
import {
  buildMemberWhatsAppLink,
  DEFAULT_SETTINGS,
  recordMemberNotification,
} from "../_shared/memberNotifications.ts";
import { recordMemberCredentialsNotification } from "../_shared/credentialNotifications.ts";
import { withPlacementRetry } from "../_shared/placementRetry.ts";

const json = (b: any, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const fail = (msg: string, status = 400) => json({ error: msg }, status);

const BodySchema = z.object({
  pin_code: z.string().trim().min(1).max(100),
  sponsor_id_input: z.string().trim().min(1).max(100),
  position: z.enum(["auto", "left", "right"]).default("auto"),
  package_id: z.string().uuid(),
  full_name: z.string().trim().min(2).max(200),
  email: z.string().trim().email().max(320),
  mobile: z.string().regex(/^\d{10,15}$/),
  password: z.string().min(6).max(128).optional(),
  terms_accepted: z.literal(true),
});

function genPassword(): string {
  const L = "ABCDEFGHJKMNPQRSTUVWXYZ";
  const l = "abcdefghjkmnpqrstuvwxyz";
  const d = "23456789";
  const pick = (s: string, n: number) =>
    Array.from({ length: n }, () => s[crypto.getRandomValues(new Uint32Array(1))[0] % s.length]).join("");
  return `${pick(L, 2)}${pick(l, 3)}${pick(d, 4)}!`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  let createdUserId: string | null = null;
  let adminClient: ReturnType<typeof createClient> | null = null;

  try {
    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return fail("Invalid request body");
    }
    const parsed = BodySchema.safeParse(rawBody);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return fail(firstIssue?.message || "Invalid registration details");
    }
    const {
      pin_code,
      sponsor_id_input,
      position,
      package_id,
      full_name,
      email,
      mobile,
      password: providedPassword,
    } = parsed.data;

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    adminClient = admin;

    // Auth caller
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");
    if (!token) return fail("Not authenticated", 401);
    const { data: callerUser } = await admin.auth.getUser(token);
    if (!callerUser?.user) return fail("Unauthorized", 401);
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
      .select("id, member_code, status")
      .eq("member_code", sCode)
      .eq("status", "active")
      .maybeSingle();
    if (!sp) return fail("Sponsor not found or inactive");

    // Centralized duplicate check (mobile/email/pan/aadhaar policy)
    const { data: dupRes, error: duplicateCheckError } = await admin.rpc("check_registration_duplicates", {
      p_email: email,
      p_mobile: mobile,
      p_pan: null,
      p_aadhaar: null,
    });
    if (duplicateCheckError) {
      console.error("Registration duplicate check failed", duplicateCheckError.message);
      return fail("Registration policy check is temporarily unavailable. Please try again.", 503);
    }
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

    const { data: pk } = await admin
      .from("packages")
      .select("id,name,invoice_amount,total_dp,total_pv,active")
      .eq("id", package_id)
      .maybeSingle();
    console.log("Registration package validation", {
      packageId: package_id,
      packagePv: pk ? Number(pk.total_pv || 0) : null,
      epinPv: Number(epin.package_pv || 0),
    });
    if (!pk || !pk.active) return fail("Selected package is not active");

    // Package Master is the source of truth for PV. A stale/zero PV snapshot on the
    // E-PIN is adopted from the package instead of blocking registration.
    const epinPv = Number(epin.package_pv || 0);
    const selectedPv = Number(pk.total_pv || 0);
    if (selectedPv < 0) return fail("Selected package has an invalid PV value.");
    if (epin.package_id && epin.package_id !== pk.id) return fail("Selected package does not match this E-PIN package.");
    if (epinPv > 0 && selectedPv !== epinPv) {
      return fail(`Package PV mismatch. Select a ${epinPv.toLocaleString("en-IN")} PV package for this E-PIN.`);
    }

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
      app_metadata: { must_change_password: true },
    });
    if (cuErr || !created.user) return fail(cuErr?.message || "Failed to create user");
    const userId = created.user.id;
    createdUserId = userId;

    // Placement, activation, package assignment, E-PIN consumption, history and
    // service-center commission are committed by one locked database transaction.
    const { data: registration, error: registrationError } = await withPlacementRetry(() => admin.rpc(
      "complete_epin_member_registration",
      {
        p_epin_id: epin.id,
        p_user_id: userId,
        p_caller_id: callerId,
        p_sponsor_member_id: sp.id,
        p_package_id: resolvedPackageId,
        p_preferred_position: position === "auto" ? null : position,
        p_full_name: full_name,
        p_email: email,
      },
    ));

    if (registrationError || !registration?.member_code) {
      const reason = registrationError?.message || "Member placement did not complete";
      const { error: rollbackError } = await admin.auth.admin.deleteUser(userId);
      if (rollbackError) {
        console.error("Registration rollback failed", {
          userId,
          reason,
          rollbackError: rollbackError.message,
        });
        return fail(`Registration failed: ${reason}. The new account could not be rolled back automatically; contact support.`, 500);
      }
      createdUserId = null;
      console.error("Registration rolled back", { userId, reason });
      return fail(`Registration failed: ${reason}`);
    }

    const memberCode = String(registration.member_code);
    // The registration is committed. Never delete this account if downstream
    // document, notification or response work fails after this point.
    createdUserId = null;

    const notificationInput = {
      memberCode,
      userId,
      memberName: full_name,
      email,
      mobile,
      sponsorId: sCode,
      registrationDate: new Date().toISOString().slice(0, 10),
      status: "Active",
    };

    // Documents + per-Member-ID notification. Both are non-blocking: the member
    // is already active, so a delivery problem must never fail registration.
    const postResults = await Promise.allSettled([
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
      (async () => {
        const welcome = await recordMemberNotification(admin, notificationInput);
        const credentials = await recordMemberCredentialsNotification(admin, notificationInput, password);
        return { welcome, credentials };
      })(),
    ]);

    // The welcome stays credential-free; the second wa.me link carries only
    // this member's temporary credentials and is never stored in history.
    const notificationResult = postResults[2];
    const waLink = notificationResult.status === "fulfilled"
      ? notificationResult.value.welcome.waLink
      : buildMemberWhatsAppLink(notificationInput, DEFAULT_SETTINGS.whatsapp_template);
    const credentialsWaLink = notificationResult.status === "fulfilled"
      ? notificationResult.value.credentials.waLink
      : null;

    return json({
      success: true,
      user_id: userId,
      member_code: memberCode,
      password,
      wa_link: waLink,
      credentials_wa_link: credentialsWaLink,
      package: pkgName,
      amount: pkgAmount,
    });
  } catch (e: any) {
    if (createdUserId && adminClient) {
      const { error: rollbackError } = await adminClient.auth.admin.deleteUser(createdUserId);
      if (rollbackError) {
        console.error("Registration exception rollback failed", {
          userId: createdUserId,
          reason: e?.message || String(e),
          rollbackError: rollbackError.message,
        });
        return json({
          error: "Registration failed and the incomplete account could not be rolled back automatically; contact support.",
        }, 500);
      }
      console.error("Registration exception rolled back", {
        userId: createdUserId,
        reason: e?.message || String(e),
      });
    }
    console.error("epin-create-user", e);
    return json({ error: e?.message || String(e) }, 500);
  }
});
