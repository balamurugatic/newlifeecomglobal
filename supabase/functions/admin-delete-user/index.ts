// Admin: permanently delete a user (auth + profile + related data)
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");
    if (!token) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify caller is admin (or super_admin)
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: userRes, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userRes?.user) {
      return new Response(JSON.stringify({ error: "Invalid session" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const callerId = userRes.user.id;

    const admin = createClient(SUPABASE_URL, SERVICE_KEY);
    const { data: roles } = await admin.from("user_roles")
      .select("role").eq("user_id", callerId);
    const isAdmin = (roles || []).some((r: any) =>
      ["admin", "super_admin"].includes(r.role)
    );
    if (!isAdmin) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => ({}));
    const target_user_id: string | undefined = body.user_id;
    const reason: string = body.reason || "";
    if (!target_user_id) {
      return new Response(JSON.stringify({ error: "user_id required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (target_user_id === callerId) {
      return new Response(JSON.stringify({ error: "Cannot delete your own account" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Remove the member's stored documents so old signed links stop working
    try {
      const { data: files } = await admin.storage.from("user-documents").list(target_user_id, { limit: 1000 });
      const paths = (files || []).map((f) => `${target_user_id}/${f.name}`);
      const { data: docRows } = await admin.from("user_documents").select("file_path").eq("user_id", target_user_id);
      for (const r of docRows || []) if (r.file_path && !paths.includes(r.file_path)) paths.push(r.file_path);
      if (paths.length) await admin.storage.from("user-documents").remove(paths);
    } catch (_) { /* best-effort */ }

    // Clean related tables (best-effort; ignore missing rows)
    const cleanupTables = [
      "user_kyc", "user_bank_details", "user_documents", "user_settings",
      "user_login_logs", "video_progress", "quiz_results",
      "wallets", "direct_wallets", "repurchase_wallets", "affiliate_wallets",
      "direct_wallet_transactions", "repurchase_wallet_transactions",
      "affiliate_wallet_transactions",
      "mlm_income", "mlm_matching_income_logs", "repurchase_matching_income_logs",
      "binary_pv_history", "mlm_package_purchases", "mlm_position_history",
      "payout_requests", "payout_logs", "withdrawal_requests",
      "invoices", "invoice_items", "payslips",
      "epin_transfers", "epin_transaction_log",
      "webinar_registrations", "meetings", "follow_ups", "complaints",
      "email_send_log", "fraud_flags", "registration_audit_logs",
      "user_orders", "user_order_items",
      "admin_2fa",
    ];
    for (const t of cleanupTables) {
      await admin.from(t).delete().eq("user_id", target_user_id);
    }
    // Genealogy and role tables
    await admin.from("mlm_members").delete().eq("user_id", target_user_id);
    await admin.from("user_roles").delete().eq("user_id", target_user_id);
    await admin.from("profiles").delete().eq("user_id", target_user_id);

    // Delete auth user (hard delete)
    const { error: delErr } = await admin.auth.admin.deleteUser(target_user_id);
    if (delErr) {
      // Auth deletion failed but data is gone; log and return partial success
      await admin.from("admin_activity_logs").insert({
        admin_id: callerId,
        target_user_id,
        action: "permanent_delete_user_partial",
        details: { reason, auth_error: delErr.message },
      });
      return new Response(JSON.stringify({
        ok: true, partial: true, warning: `Data removed; auth delete failed: ${delErr.message}`,
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    await admin.from("admin_activity_logs").insert({
      admin_id: callerId,
      target_user_id,
      action: "permanent_delete_user",
      details: { reason },
    });

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e?.message || String(e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
