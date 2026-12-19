// Admin: permanently delete an incorrectly created Member ID.
// - "preview" shows what is linked to the ID and why deletion may be refused.
// - "delete" needs the typed Member ID, removes the member's own records in one
//   database transaction (purge_member_records), then removes the sign-in account.
// Only the reviewed descendant group is removed; outsiders are never touched.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";
import { getCaller } from "../_shared/caller.ts";

const BodySchema = z.object({
  action: z.enum(["preview", "delete"]),
  member_code: z.string().trim().min(1).max(40).optional(),
  user_id: z.string().uuid().optional(),
  confirm_member_code: z.string().max(40).optional(),
  group_token: z.string().length(32).optional(),
  reason: z.string().trim().max(500).optional(),
}).refine((b) => !!b.member_code || !!b.user_id, { message: "Member ID is required", path: ["member_code"] });

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const normalize = (v: string) => (v || "").replace(/\s+/g, "").toUpperCase();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const parsed = BodySchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: "Invalid request", fields: parsed.error.flatten().fieldErrors }, 400);
    const { action, member_code, user_id, confirm_member_code, group_token, reason } = parsed.data;

    // Only a signed-in, active admin: suspended and trashed admins are rejected by getCaller.
    const caller = await getCaller(req);
    if (!caller.userId) return json({ error: "Unauthorized" }, 401);
    if (caller.internal || !caller.isAdmin) return json({ error: "Admin access required" }, 403);

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const userClient = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") || "" } },
    });
    const { data: twoFactorOk, error: twoFactorError } = await userClient.rpc("admin_2fa_satisfied");
    if (twoFactorError || !twoFactorOk) return json({ error: "Two-factor verification required" }, 403);

    const admin = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    // Resolve the one account the Member ID belongs to.
    let targetId = user_id || "";
    if (member_code) {
      const { data: rows, error } = await admin.from("mlm_members")
        .select("user_id").eq("member_code", normalize(member_code)).limit(2);
      if (error) return json({ error: "Could not check Member ID" }, 500);
      if (!rows?.length) return action === "preview" ? json({ found: false }) : json({ error: "Member not found" }, 404);
      if (rows.length > 1) return json({ error: "More than one account uses this Member ID; nothing was deleted" }, 409);
      targetId = rows[0].user_id;
    }

    const { data: check, error: checkError } = await admin.rpc("member_delete_group_check", { p_user_id: targetId });
    if (checkError) return json({ error: "Could not check related records" }, 500);
    if (!check?.found) return action === "preview" ? json({ found: false }) : json({ error: "Member not found" }, 404);

    const blockers: string[] = [...(check.blockers || [])];
    if ((check.members || []).some((m: any) => m.user_id === caller.userId)) blockers.unshift("You cannot delete your own account");
    const expected = normalize(check.member_code || "") || "DELETE";

    if (action === "preview") {
      const { data: authUser } = await admin.auth.admin.getUserById(targetId);
      return json({ ...check, blockers, email: authUser?.user?.email ?? null, confirm_text: expected });
    }

    if (blockers.length) return json({ error: `This Member ID cannot be deleted: ${blockers.join("; ")}`, blockers }, 409);
    if (normalize(confirm_member_code || "") !== expected) {
      return json({ error: "The typed Member ID does not match" }, 400);
    }

    if (!group_token || group_token !== check.group_token) return json({ error: "The affected group changed. Search again and review all Member IDs" }, 409);

    // Remember each confirmed member's files before their rows disappear.
    const paths: string[] = [];
    for (const member of check.members) {
    const fileUserId = member.user_id;
    try {
      const { data: files } = await admin.storage.from("user-documents").list(fileUserId, { limit: 1000 });
      for (const f of files || []) paths.push(`${fileUserId}/${f.name}`);
      const { data: docRows } = await admin.from("user_documents").select("file_path").eq("user_id", fileUserId);
      for (const r of docRows || []) if (r.file_path && !paths.includes(r.file_path)) paths.push(r.file_path);
    } catch (_) { /* file listing is best-effort */ }
    }

    // One transaction: every check is repeated, and either all of the member's
    // rows and the activity log entry are written, or nothing changes.
    const { data: purged, error: purgeError } = await admin.rpc("purge_member_group", {
      p_user_id: targetId, p_admin_id: caller.userId, p_confirm: confirm_member_code || "", p_group_token: group_token, p_reason: reason || null,
    });
    if (purgeError) return json({ error: purgeError.message || "Deletion was refused; nothing was deleted" }, 409);

    if (paths.length) {
      try { await admin.storage.from("user-documents").remove(paths); } catch (_) { /* best-effort */ }
    }

    const pending: string[] = [];
    for (const member of purged.members) {
      let authError = (await admin.auth.admin.deleteUser(member.user_id)).error;
      if (authError) authError = (await admin.auth.admin.deleteUser(member.user_id)).error;
      if (authError) {
        pending.push(member.member_code || member.user_id);
        await admin.auth.admin.updateUserById(member.user_id, { ban_duration: "876000h" });
        await admin.from("admin_activity_logs").insert({
          admin_id: caller.userId, target_user_id: member.user_id, action: "permanent_delete_member_login_pending",
          details: { member_code: member.member_code, auth_error: authError.message },
        });
      }
    }
    return json({ ok: true, partial: pending.length > 0, member_code: check.member_code,
      removed: purged.removed, member_count: purged.members.length,
      warning: pending.length ? `Member records removed; sign-in removal needs attention for: ${pending.join(", ")}` : undefined });
  } catch (e) {
    return json({ error: (e as Error)?.message || String(e) }, 500);
  }
});
