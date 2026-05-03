import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok");
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );
  const { data, error } = await admin.auth.admin.updateUserById(
    "1fb9731f-b9f8-4b03-be9b-dd8158914c0a",
    { password: "Newlife@bala" }
  );
  return new Response(JSON.stringify({ ok: !error, error: error?.message, email: data?.user?.email }), { headers: { "Content-Type": "application/json" } });
});
