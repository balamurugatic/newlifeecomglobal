// Admin password reset: sends a Supabase password-recovery email to the target user.
// Caller must be authenticated as an admin.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: any, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { user_id, new_password, generate_and_reveal } = await req.json();
    if (!user_id) return json({ error: "user_id required" }, 400);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Verify caller is admin
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing auth" }, 401);
    const { data: caller } = await supabase.auth.getUser(authHeader.replace("Bearer ", ""));
    if (!caller?.user) return json({ error: "Unauthorized" }, 401);
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: caller.user.id,
      _role: "admin",
    });
    if (!isAdmin) return json({ error: "Admin only" }, 403);

    // Get target user email
    const { data: target, error: gErr } = await supabase.auth.admin.getUserById(user_id);
    if (gErr || !target.user) return json({ error: gErr?.message || "User not found" }, 404);

    // If admin supplied a new password — set it directly.
    if (new_password) {
      const { error } = await supabase.auth.admin.updateUserById(user_id, { password: new_password });
      if (error) return json({ error: error.message }, 400);
      await supabase.from("admin_activity_logs").insert({
        admin_id: caller.user.id,
        target_user_id: user_id,
        action: "admin_set_password",
        details: { method: "direct" },
      });
      return json({ success: true, mode: "direct", password: new_password });
    }

    // Generate a strong temp password and reveal it to the admin once.
    if (generate_and_reveal) {
      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
      let pw = "";
      const buf = new Uint8Array(12);
      crypto.getRandomValues(buf);
      for (let i = 0; i < buf.length; i++) pw += chars[buf[i] % chars.length];
      pw += "@9";
      const { error } = await supabase.auth.admin.updateUserById(user_id, { password: pw });
      if (error) return json({ error: error.message }, 400);
      await supabase.from("admin_activity_logs").insert({
        admin_id: caller.user.id,
        target_user_id: user_id,
        action: "admin_generate_password",
        details: { method: "generated_revealed" },
      });
      return json({ success: true, mode: "generated", password: pw, email: target.user.email });
    }

    // Otherwise: email a recovery link to user
    const { error: rErr } = await supabase.auth.resetPasswordForEmail(target.user.email!, {
      redirectTo: "https://newlifeecom.shop/reset-password",
    });
    if (rErr) return json({ error: rErr.message }, 400);

    await supabase.from("admin_activity_logs").insert({
      admin_id: caller.user.id,
      target_user_id: user_id,
      action: "admin_reset_password",
      details: { method: "email_link" },
    });

    return json({ success: true, mode: "email", to: target.user.email });
  } catch (e: any) {
    console.error("admin-reset-password error", e);
    return json({ error: e?.message || String(e) }, 500);
  }
});
