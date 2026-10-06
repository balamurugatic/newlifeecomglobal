import { createClient } from "npm:@supabase/supabase-js@2";
import * as OTPAuth from "npm:otpauth@9.5.1";
import QRCode from "npm:qrcode@1.5.4";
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
    const email = (claimsData.claims.email as string) || "admin";

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Verify admin role
    const { data: isAdminData } = await admin.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!isAdminData) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const secret = new OTPAuth.Secret({ size: 20 });
    const totp = new OTPAuth.TOTP({
      issuer: "NEWLIFE Admin",
      label: email,
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      secret,
    });
    const otpauthUrl = totp.toString();
    const qrDataUrl = await QRCode.toDataURL(otpauthUrl);

    // backup codes
    const backupCodes: string[] = [];
    for (let i = 0; i < 8; i++) {
      {
        const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        const r = crypto.getRandomValues(new Uint32Array(10));
        const c = Array.from(r, (n) => A[n % A.length]).join("");
        backupCodes.push(c.slice(0, 5) + "-" + c.slice(5));
      }
    }

    // upsert (not yet enabled)
    await admin.from("admin_2fa").upsert({
      user_id: userId,
      secret: secret.base32,
      enabled: false,
      backup_codes: backupCodes,
    }, { onConflict: "user_id" });

    return new Response(JSON.stringify({
      qr: qrDataUrl,
      secret: secret.base32,
      backup_codes: backupCodes,
      otpauth: otpauthUrl,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
