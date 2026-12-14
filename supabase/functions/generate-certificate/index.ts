import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const Body = z.object({ name: z.string().trim().min(2).max(120), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: auth } },
    });
    const { data: c, error: ce } = await userClient.auth.getClaims(auth.slice(7));
    if (ce || !c?.claims) return json({ error: "Unauthorized" }, 401);
    const uid = c.claims.sub as string;
    const [{ data: a }, { data: sa }, { data: tf }] = await Promise.all([
      userClient.rpc("has_role", { _user_id: uid, _role: "admin" }),
      userClient.rpc("has_role", { _user_id: uid, _role: "super_admin" }),
      userClient.rpc("admin_2fa_satisfied"),
    ]);
    if (!a && !sa) return json({ error: "Only admins can generate certificates" }, 403);
    if (!tf) return json({ error: "Two-factor verification required" }, 403);

    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: "Invalid input", fields: parsed.error.flatten().fieldErrors }, 400);
    const { name, date } = parsed.data;
    const d = new Date(date + "T00:00:00Z");
    if (isNaN(d.getTime())) return json({ error: "Invalid date" }, 400);
    const formatted = d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    const serial = `NLC-${date.replace(/-/g, "")}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    await admin.from("admin_activity_logs").insert({
      admin_id: uid, action: "certificate_generated", details: { name, date, serial },
    }).then(() => {}, () => {});

    const g = "hsl(145,55%,28%)", gold = "hsl(42,85%,50%)";
    const corner = (pos: string) => `<div style="position:absolute;${pos};width:60px;height:60px"></div>`;
    const html = `<div style="width:100%;max-width:800px;margin:0 auto;aspect-ratio:1.414;border:8px double ${g};border-radius:8px;background:linear-gradient(135deg,#f8fdf5 0%,#fff 50%,#fefcf0 100%);padding:48px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;position:relative;overflow:hidden;font-family:Inter,sans-serif">
${corner(`top:16px;left:16px;border-top:3px solid ${gold};border-left:3px solid ${gold}`)}${corner(`top:16px;right:16px;border-top:3px solid ${gold};border-right:3px solid ${gold}`)}${corner(`bottom:16px;left:16px;border-bottom:3px solid ${gold};border-left:3px solid ${gold}`)}${corner(`bottom:16px;right:16px;border-bottom:3px solid ${gold};border-right:3px solid ${gold}`)}
<p style="font-family:Outfit;font-size:12px;letter-spacing:4px;color:#666;text-transform:uppercase;margin-bottom:8px">NEWLIFE GLOBAL E-COMMERCE PVT LTD</p>
<h2 style="font-family:Outfit;font-size:36px;font-weight:800;color:${g};margin-bottom:8px">Certificate of Completion</h2>
<p style="font-size:14px;color:#888;margin-bottom:24px">This is proudly presented to</p>
<p style="font-family:Outfit;font-size:32px;font-weight:700;color:hsl(42,85%,40%);border-bottom:2px solid ${gold};padding-bottom:8px;margin-bottom:24px;min-width:300px">${esc(name)}</p>
<p style="font-size:14px;color:#555;max-width:500px;line-height:1.6;margin-bottom:32px">For successfully completing the NEWLIFE Distributor Training Program, demonstrating commitment to personal growth and professional excellence.</p>
<div style="display:flex;justify-content:space-between;width:100%;max-width:500px">
<div><p style="font-family:Outfit;font-weight:600;font-size:14px;color:#333;border-top:1px solid #ccc;padding-top:8px">${esc(formatted)}</p><p style="font-size:11px;color:#999">Date</p></div>
<div><p style="font-family:Outfit;font-weight:600;font-size:14px;color:#333;border-top:1px solid #ccc;padding-top:8px">NEWLIFE GLOBAL</p><p style="font-size:11px;color:#999">Authorized Signature</p></div></div>
<p style="position:absolute;bottom:24px;font-size:10px;color:#999;letter-spacing:1px">Certificate No. ${serial}</p></div>`;
    return json({ html, serial });
  } catch (_e) {
    return json({ error: "Could not generate certificate" }, 500);
  }
});
