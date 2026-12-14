// Admin password recovery and one-time temporary-password viewing.
// Existing passwords are never retrieved or stored. A viewed password is a new
// temporary replacement, requires change at next login, and is audit logged.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";
import { getCaller } from "../_shared/caller.ts";
import {
  generateTemporaryPassword,
  setTemporaryPassword,
} from "../_shared/temporaryPassword.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const BodySchema = z.object({
  user_id: z.string().uuid(),
  new_password: z.string().min(6).max(128).optional(),
  generate_and_reveal: z.boolean().optional(),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const parsed = BodySchema.safeParse(await req.json());
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
    const { user_id, new_password, generate_and_reveal } = parsed.data;

    const caller = await getCaller(req);
    if (!caller.userId || !caller.isAdmin) return json({ error: "Admin access required" }, 403);

    const authHeader = req.headers.get("Authorization") || "";
    if (!caller.internal) {
      const userClient = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_ANON_KEY")!,
        { global: { headers: { Authorization: authHeader } } },
      );
      const { data: twoFactorSatisfied, error: twoFactorError } = await userClient.rpc("admin_2fa_satisfied");
      if (twoFactorError || !twoFactorSatisfied) {
        return json({ error: "Two-factor verification required" }, 403);
      }
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { data: target, error: targetError } = await admin.auth.admin.getUserById(user_id);
    if (targetError || !target.user?.email) return json({ error: "User not found" }, 404);

    const recordAccess = async (action: string, details: Record<string, unknown>) => {
      const { error } = await admin.from("admin_activity_logs").insert({
        admin_id: caller.userId,
        target_user_id: user_id,
        action,
        details,
      });
      if (error) throw new Error(`Audit record failed: ${error.message}`);
    };

    if (new_password) {
      const password = await setTemporaryPassword(admin, user_id, new_password);
      await recordAccess("admin_set_temporary_password", {
        method: "direct",
        must_change_password: true,
      });
      return json({ success: true, mode: "direct", password });
    }

    if (generate_and_reveal) {
      const password = await setTemporaryPassword(admin, user_id, generateTemporaryPassword());
      await recordAccess("admin_view_temporary_password", {
        method: "temporary_reset_revealed",
        must_change_password: true,
      });
      return json({
        success: true,
        mode: "generated",
        password,
        email: target.user.email,
      });
    }

    const { error: resetError } = await admin.auth.resetPasswordForEmail(target.user.email, {
      redirectTo: "https://newlifeecom.shop/reset-password",
    });
    if (resetError) return json({ error: resetError.message }, 400);

    await recordAccess("admin_reset_password", { method: "email_link" });
    return json({ success: true, mode: "email", to: target.user.email });
  } catch (error: any) {
    console.error("admin-reset-password error", error?.message || String(error));
    return json({ error: error?.message || String(error) }, 500);
  }
});
