import { createClient } from "npm:@supabase/supabase-js@2";
import * as OTPAuth from "npm:otpauth@9.5.1";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { code, mode } = await req.json(); // mode: 'enroll' | 'challenge'
    if (!code || typeof code !== "string") {
      return new Response(JSON.stringify({ error: "Code required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );
    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: ce } = await userClient.auth.getClaims(token);
    if (ce || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = claimsData.claims.sub as string;
    const sessionId = (claimsData.claims as any).session_id as string | undefined;

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );
    const { data: row } = await admin.from("admin_2fa").select("*").eq("user_id", userId).maybeSingle();
    if (!row) {
      return new Response(JSON.stringify({ error: "Not enrolled" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let valid = false;
    const clean = code.replace(/\s|-/g, "").toUpperCase();

    // Try TOTP first
    if (/^\d{6}$/.test(clean)) {
      const totp = new OTPAuth.TOTP({
        issuer: "NEWLIFE Admin",
        secret: OTPAuth.Secret.fromBase32(row.secret),
      });
      const delta = totp.validate({ token: clean, window: 1 });
      valid = delta !== null;
    } else if ((row.backup_codes || []).includes(clean)) {
      // consume backup code
      const remaining = (row.backup_codes || []).filter((c: string) => c !== clean);
      await admin.from("admin_2fa").update({ backup_codes: remaining }).eq("user_id", userId);
      valid = true;
    }

    if (!valid) {
      return new Response(JSON.stringify({ error: "Invalid code" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const update: any = { last_used_at: new Date().toISOString(), verified_session_id: sessionId ?? null };
    if (mode === "enroll") {
      update.enabled = true;
      update.verified_at = new Date().toISOString();
    } else {
      update.verified_at = new Date().toISOString();
    }
    await admin.from("admin_2fa").update(update).eq("user_id", userId);

    return new Response(JSON.stringify({ success: true, enabled: row.enabled || mode === "enroll" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
