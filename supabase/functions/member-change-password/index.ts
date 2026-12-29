import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";
import { getCaller } from "../_shared/caller.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const BodySchema = z.object({
  new_password: z.string().min(6).max(128),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const caller = await getCaller(req);
  if (!caller.userId || caller.internal) return json({ error: "Not authenticated" }, 401);

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return json({ error: "Invalid request body" }, 400);
  }
  const parsed = BodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return json({ error: parsed.error.flatten().fieldErrors }, 400);
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  // Suspended or trashed accounts cannot change their credentials.
  const { data: prof, error: profErr } = await admin
    .from("profiles").select("suspended_at, deleted_at").eq("user_id", caller.userId).maybeSingle();
  if (profErr) return json({ error: "Could not verify account status" }, 500);
  if (prof?.suspended_at || prof?.deleted_at) return json({ error: "This account is suspended" }, 403);

  const { data: target, error: readError } = await admin.auth.admin.getUserById(caller.userId);
  if (readError || !target.user) return json({ error: "Account not found" }, 404);

  const { error } = await admin.auth.admin.updateUserById(caller.userId, {
    password: parsed.data.new_password,
    app_metadata: {
      ...(target.user.app_metadata || {}),
      must_change_password: false,
    },
  });
  if (error) return json({ error: error.message }, 400);

  return json({ success: true });
});
