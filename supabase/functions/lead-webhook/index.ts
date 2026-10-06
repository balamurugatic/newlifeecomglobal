import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "POST only" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();
    const secretEnv = Deno.env.get("LEAD_WEBHOOK_SECRET");
    {
      const provided = req.headers.get("x-webhook-secret") || body.secret;
      if (!secretEnv || !provided || provided !== secretEnv) {
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const source = String(body.source || "website").toLowerCase();
    const validSources = ["facebook", "google", "whatsapp", "manual", "website"];
    if (!validSources.includes(source)) {
      return new Response(JSON.stringify({ error: "Invalid source" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const name = String(body.name || body.full_name || "Unknown").slice(0, 100);
    const mobile = body.mobile ? String(body.mobile).slice(0, 20) : null;
    const email = body.email ? String(body.email).toLowerCase().slice(0, 255) : null;

    if (!mobile && !email) {
      return new Response(JSON.stringify({ error: "mobile or email required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data, error } = await admin
      .from("crm_leads")
      .insert({
        source,
        name,
        mobile,
        email,
        city: body.city ? String(body.city).slice(0, 100) : null,
        state: body.state ? String(body.state).slice(0, 100) : null,
        interest: ["mlm", "product", "realestate"].includes(body.interest) ? body.interest : "mlm",
        notes: body.notes ? String(body.notes).slice(0, 2000) : null,
        utm_source: body.utm_source || null,
        utm_medium: body.utm_medium || null,
        utm_campaign: body.utm_campaign || null,
        raw_payload: body,
      })
      .select("id")
      .single();

    if (error) throw error;
    return new Response(JSON.stringify({ success: true, id: data.id }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
