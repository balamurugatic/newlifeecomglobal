// Identify the caller of an edge function.
// - internal: request carries the service-role key (server-to-server / cron)
// - otherwise: validates the user JWT and checks admin role
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

export type Caller = { internal: boolean; userId: string | null; isAdmin: boolean };

export async function getCaller(req: Request): Promise<Caller> {
  const auth = req.headers.get("Authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "").trim();
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  if (!token) return { internal: false, userId: null, isAdmin: false };
  if (token === serviceKey) return { internal: true, userId: null, isAdmin: true };

  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, serviceKey);
  const { data, error } = await admin.auth.getUser(token);
  const userId = !error && data?.user ? data.user.id : null;
  if (!userId) return { internal: false, userId: null, isAdmin: false };

  const { data: roles } = await admin
    .from("user_roles").select("role").eq("user_id", userId)
    .in("role", ["admin", "super_admin"]);
  if (!roles?.length) return { internal: false, userId, isAdmin: false };
  // Suspended or trashed accounts lose admin powers immediately.
  // A failed lookup never grants admin access.
  const { data: prof, error: profErr } = await admin
    .from("profiles").select("suspended_at, deleted_at").eq("user_id", userId).maybeSingle();
  if (profErr) return { internal: false, userId, isAdmin: false };
  return { internal: false, userId, isAdmin: !prof?.suspended_at && !prof?.deleted_at };
}
