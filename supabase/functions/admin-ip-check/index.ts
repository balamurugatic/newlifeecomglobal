import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

function ipInCidr(ip: string, cidr: string): boolean {
  try {
    if (!cidr.includes("/")) return ip === cidr;
    const [range, bitsStr] = cidr.split("/");
    const bits = parseInt(bitsStr, 10);
    // Only IPv4 for simplicity
    const toInt = (s: string) =>
      s.split(".").reduce((a, b) => (a << 8) + parseInt(b, 10), 0) >>> 0;
    if (!/^\d+\.\d+\.\d+\.\d+$/.test(ip) || !/^\d+\.\d+\.\d+\.\d+$/.test(range)) return false;
    const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
    return (toInt(ip) & mask) === (toInt(range) & mask);
  } catch {
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const xff = req.headers.get("x-forwarded-for") || "";
    const ip = xff.split(",")[0].trim() || req.headers.get("cf-connecting-ip") || "";

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );
    const { data: rules } = await admin
      .from("admin_ip_allowlist")
      .select("cidr")
      .eq("enabled", true);

    // No rules → unrestricted
    if (!rules || rules.length === 0) {
      return new Response(JSON.stringify({ allowed: true, ip, mode: "open" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const allowed = rules.some((r) => ipInCidr(ip, r.cidr));
    return new Response(JSON.stringify({ allowed, ip, mode: "enforced" }), {
      status: allowed ? 200 : 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e), allowed: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
