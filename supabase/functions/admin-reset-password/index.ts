import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok");
  const { secret, user_id, password } = await req.json();
  if (secret !== Deno.env.get("RAZORPAY_KEY_SECRET")) {
    return new Response(JSON.stringify({ error: "forbidden" }), { status: 403 });
  }
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );
  const { data, error } = await admin.auth.admin.updateUserById(user_id, { password });
  return new Response(JSON.stringify({ data, error }), { headers: { "Content-Type": "application/json" } });
});
