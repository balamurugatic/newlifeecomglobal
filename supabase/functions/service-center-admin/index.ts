// Service Center management (separate from normal users).
//   login (public)            -> login_user_id or center code + password
//   create / update / set_status / reset_password / delete  (admin only)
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
const LOGIN_RE = /^[A-Za-z0-9._-]{4,30}$/;

const genPassword = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const buf = new Uint8Array(10);
  crypto.getRandomValues(buf);
  let pw = "";
  for (const b of buf) pw += chars[b % chars.length];
  return pw + "@" + (2 + (buf[0] % 8));
};
const s = (v: unknown) => { const t = String(v ?? "").trim(); return t || null; };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? "");
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    if (action === "login") {
      const id = String(body.login_id ?? body.center_code ?? "").trim();
      const password = String(body.password ?? "");
      if (!id || !password) return json({ error: "Login ID and password required" }, 400);
      const up = id.toUpperCase();
      const { data: rows } = await admin.from("service_centers")
        .select("login_email, status, deleted_at, login_user_id, center_code")
        .or(`center_code.eq.${up.replace(/[^A-Z0-9._-]/g, "")},login_user_id.ilike.${id.replace(/[^A-Za-z0-9._-]/g, "")}`)
        .limit(2);
      const data = (rows ?? [])[0];
      if (!data?.login_email || data.deleted_at) return json({ error: "Invalid login ID or password" }, 401);
      if (data.status !== "active") return json({ error: "This service center is inactive. Contact admin." }, 403);
      const anon = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false } });
      const { data: auth, error } = await anon.auth.signInWithPassword({ email: data.login_email, password });
      if (error || !auth.session) return json({ error: "Invalid login ID or password" }, 401);
      return json({ access_token: auth.session.access_token, refresh_token: auth.session.refresh_token });
    }

    // ---- admin only ----
    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    if (!token) return json({ error: "Not authenticated" }, 401);
    const { data: { user } } = await admin.auth.getUser(token);
    if (!user) return json({ error: "Not authenticated" }, 401);
    const { data: roleRows } = await admin.from("user_roles").select("role").eq("user_id", user.id)
      .in("role", ["admin", "super_admin"]);
    if (!roleRows?.length) return json({ error: "Not authorized" }, 403);
    const audit = (act: string, center_id: string, details: Record<string, unknown> = {}) =>
      admin.from("admin_activity_logs").insert({ admin_id: user.id, action: act, details: { center_id, ...details } });

    const loadCenter = async (id: string) => {
      const { data } = await admin.from("service_centers").select("*").eq("id", id).is("deleted_at", null).maybeSingle();
      return data;
    };
    const loginTaken = async (login: string, exceptId?: string) => {
      let q = admin.from("service_centers").select("id").ilike("login_user_id", login);
      if (exceptId) q = q.neq("id", exceptId);
      const { data } = await q;
      if (data?.length) return true;
      const { data: m } = await admin.from("mlm_members").select("id").ilike("member_code", login).limit(1);
      return !!m?.length;
    };

    if (action === "create") {
      const name = s(body.name);
      const login_user_id = s(body.login_user_id);
      const password = String(body.password ?? "") || genPassword();
      if (!name) return json({ error: "Service Center Name is required" }, 400);
      if (!login_user_id || !LOGIN_RE.test(login_user_id))
        return json({ error: "Login User ID must be 4-30 letters/numbers (. _ - allowed)" }, 400);
      if (password.length < 8) return json({ error: "Password must be at least 8 characters" }, 400);
      if (await loginTaken(login_user_id)) return json({ error: "Login User ID already in use" }, 409);

      const { data: center_code, error: codeErr } = await admin.rpc("generate_center_code");
      if (codeErr || !center_code) return json({ error: codeErr?.message ?? "Could not generate ID" }, 500);
      const login_email = `${String(center_code).toLowerCase()}@${EMAIL_DOMAIN}`;
      const { data: created, error: authErr } = await admin.auth.admin.createUser({
        email: login_email, password, email_confirm: true,
        user_metadata: { full_name: name, kind: "service_center", center_code },
      });
      if (authErr || !created?.user) return json({ error: authErr?.message ?? "Could not create login" }, 500);
      const { data: center, error: insErr } = await admin.from("service_centers").insert({
        center_code, name, login_user_id, login_email, user_id: created.user.id, status: body.status === "inactive" ? "inactive" : "active",
        created_by: user.id, contact_person: s(body.contact_person), contact_number: s(body.mobile),
        email: s(body.email), address: s(body.address), district: s(body.district), state: s(body.state), pincode: s(body.pincode),
      }).select("*").single();
      if (insErr) {
        await admin.auth.admin.deleteUser(created.user.id);
        return json({ error: insErr.message }, 500);
      }
      // Mark linked profile so it never counts as a normal user
      await admin.from("profiles").update({ is_service_center: true }).eq("user_id", created.user.id);
      await audit("service_center_create", center.id, { center_code });
      return json({ success: true, center, password });
    }

    const center_id = String(body.center_id ?? "");
    const c = center_id ? await loadCenter(center_id) : null;
    if (!c) return json({ error: "Service center not found" }, 404);

    if (action === "update") {
      const login_user_id = s(body.login_user_id) ?? c.login_user_id;
      const name = s(body.name);
      if (!name) return json({ error: "Service Center Name is required" }, 400);
      if (!login_user_id || !LOGIN_RE.test(login_user_id))
        return json({ error: "Login User ID must be 4-30 letters/numbers (. _ - allowed)" }, 400);
      if (await loginTaken(login_user_id, c.id)) return json({ error: "Login User ID already in use" }, 409);
      const status = body.status === "inactive" ? "inactive" : "active";
      const { data, error } = await admin.from("service_centers").update({
        name, login_user_id, contact_person: s(body.contact_person), contact_number: s(body.mobile),
        email: s(body.email), address: s(body.address), district: s(body.district), state: s(body.state),
        pincode: s(body.pincode), status, updated_at: new Date().toISOString(),
      }).eq("id", c.id).select("*").single();
      if (error) return json({ error: error.message }, 500);
      if (c.user_id) await admin.auth.admin.updateUserById(c.user_id, { ban_duration: status === "active" ? "none" : "876000h" });
      await audit("service_center_update", c.id);
      return json({ success: true, center: data });
    }

    if (action === "set_status") {
      const status = body.status === "inactive" ? "inactive" : "active";
      const { error } = await admin.from("service_centers").update({ status, updated_at: new Date().toISOString() }).eq("id", c.id);
      if (error) return json({ error: error.message }, 500);
      if (c.user_id) {
        const { error: be } = await admin.auth.admin.updateUserById(c.user_id, { ban_duration: status === "active" ? "none" : "876000h" });
        if (be) return json({ error: be.message }, 500);
      }
      await audit("service_center_status", c.id, { status });
      return json({ success: true, status });
    }

    if (action === "reset_password" || action === "set_password") {
      if (!c.user_id) return json({ error: "Center has no linked login" }, 404);
      const password = String(body.password ?? "") || genPassword();
      if (password.length < 8) return json({ error: "Password must be at least 8 characters" }, 400);
      const { error } = await admin.auth.admin.updateUserById(c.user_id, { password });
      if (error) return json({ error: error.message }, 500);
      // Old password stops working immediately; banned accounts cannot refresh sessions
      await audit("service_center_password_reset", c.id);
      return json({ success: true, password });
    }

    if (action === "delete") {
      // Soft delete: keep wallets, E-PINs and history; revoke login permanently.
      const { error } = await admin.from("service_centers").update({
        deleted_at: new Date().toISOString(), status: "inactive", updated_at: new Date().toISOString(),
      }).eq("id", c.id);
      if (error) return json({ error: error.message }, 500);
      if (c.user_id) {
        await admin.auth.admin.updateUserById(c.user_id, { ban_duration: "876000h" });
      }
      await audit("service_center_delete", c.id, { center_code: c.center_code });
      return json({ success: true });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
