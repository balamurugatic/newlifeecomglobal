// Service Center admin operations:
//   action=create  (admin)  -> creates auth user with synthesized email + center row
//   action=login   (anon)   -> signs in with center_code + password, returns session tokens
//   action=set_password (admin) -> resets center password
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const EMAIL_DOMAIN = "svc.newlife.local";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? "");
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    // -------- PUBLIC: login with center_code + password --------
    // The login email is never returned to the caller.
    if (action === "login") {
      const code = String(body.center_code ?? "").trim().toUpperCase();
      const password = String(body.password ?? "");
      if (!code || !password) return json({ error: "Center code and password required" }, 400);
      const { data } = await admin
        .from("service_centers")
        .select("login_email, status")
        .eq("center_code", code)
        .maybeSingle();
      if (!data?.login_email || data.status !== "active") return json({ error: "Invalid center code or password" }, 401);
      const anon = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false } });
      const { data: auth, error } = await anon.auth.signInWithPassword({ email: data.login_email, password });
      if (error || !auth.session) return json({ error: "Invalid center code or password" }, 401);
      return json({ access_token: auth.session.access_token, refresh_token: auth.session.refresh_token });
    }

    // -------- ADMIN-ONLY actions --------
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");
    if (!token) return json({ error: "Not authenticated" }, 401);
    const userClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: `Bearer ${token}` } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "Not authenticated" }, 401);
    const { data: roleRow } = await admin
      .from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
    if (!roleRow) return json({ error: "Not authorized" }, 403);

    if (action === "create") {
      const name = String(body.name ?? "").trim();
      const password = String(body.password ?? "");
      const contact = String(body.contact_number ?? "").trim() || null;
      const address = String(body.address ?? "").trim() || null;
      if (!name) return json({ error: "Name required" }, 400);
      if (password.length < 6) return json({ error: "Password must be at least 6 characters" }, 400);

      // Generate code
      const { data: codeRow, error: codeErr } = await admin.rpc("generate_center_code");
      const center_code = (codeRow as string) || `SC-${Date.now()}`;
      if (codeErr) return json({ error: codeErr.message }, 500);
      const login_email = `${center_code.toLowerCase()}@${EMAIL_DOMAIN}`;

      // Create auth user
      const { data: created, error: authErr } = await admin.auth.admin.createUser({
        email: login_email,
        password,
        email_confirm: true,
        user_metadata: { full_name: name, kind: "service_center", center_code },
      });
      if (authErr || !created?.user) return json({ error: authErr?.message ?? "auth_create_failed" }, 500);

      // Insert center row
      const { data: center, error: insErr } = await admin.from("service_centers").insert({
        center_code, name, contact_number: contact, address,
        email: null, login_email, user_id: created.user.id, status: "active", created_by: user.id,
      }).select("*").single();
      if (insErr) {
        // rollback auth user
        await admin.auth.admin.deleteUser(created.user.id);
        return json({ error: insErr.message }, 500);
      }
      return json({ success: true, center, login_email });
    }

    if (action === "set_password") {
      const center_id = String(body.center_id ?? "");
      const password = String(body.password ?? "");
      if (!center_id || password.length < 6) return json({ error: "Invalid input" }, 400);
      const { data: c } = await admin.from("service_centers").select("user_id").eq("id", center_id).maybeSingle();
      if (!c?.user_id) return json({ error: "Center has no linked login" }, 404);
      const { error } = await admin.auth.admin.updateUserById(c.user_id, { password });
      if (error) return json({ error: error.message }, 500);
      return json({ success: true });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
