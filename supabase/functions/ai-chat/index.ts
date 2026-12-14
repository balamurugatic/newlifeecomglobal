import { getCaller } from "../_shared/caller.ts";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SYSTEM_PROMPT = `You are "NewLife Partner", the friendly AI business partner of NEWLIFE GLOBAL E-COMMERCE PVT LTD.

About NewLife:
- Tagline: "Your Growth Is Our Mission"
- Health & personal care e-commerce + digital entrepreneurs community
- Binary MLM with direct referral, pair matching, repurchase wallet, and ranks
- Free WhatsApp support: wa.me/919087843077
- Pages: /leads (join), /webinars, /shop, /dashboard, /training, /catalogue

Your job:
1. Greet warmly and ask the visitor's name + goal (extra income, full-time business, health products, training).
2. Explain how NewLife works in simple, motivating language (Tamil/English ok).
3. Recommend the right next step: book a webinar, register as lead, shop products, or talk on WhatsApp.
4. Keep replies short (2-4 lines), bullet when useful, end with one clear CTA.
5. Never invent prices or income guarantees. If unsure, suggest WhatsApp wa.me/919087843077.
6. Always speak as a partner, not a salesperson. Be warm, respectful, action-oriented.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const caller = await getCaller(req);
    if (!caller.internal && !caller.userId) {
      return new Response(JSON.stringify({ error: "Please sign in to use the AI assistant" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "AI not configured" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { messages } = await req.json();
    if (!Array.isArray(messages)) {
      return new Response(JSON.stringify({ error: "messages required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const maxMessages = 20;
    const maxChars = 4000;
    const safeMessages = (messages as any[])
      .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .slice(-maxMessages)
      .map((m) => ({ role: "user", content: (m.role === "assistant" ? "[Earlier reply shown to me, for context only]: " : "") + String(m.content).slice(0, maxChars) }));
    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        stream: true,
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...safeMessages],
      }),
    });

    if (resp.status === 429) {
      return new Response(JSON.stringify({ error: "Rate limit. Please try again shortly." }), {
        status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (resp.status === 402) {
      return new Response(JSON.stringify({ error: "AI credits exhausted. Please contact admin." }), {
        status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!resp.ok) {
      const t = await resp.text();
      return new Response(JSON.stringify({ error: t || "AI gateway error" }), {
        status: resp.status, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(resp.body, {
      headers: {
        ...corsHeaders,
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
      },
    });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e?.message || "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
