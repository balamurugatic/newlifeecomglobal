// AI Business Assistant — personalized coaching for a signed-in member.
// Streams SSE from Lovable AI Gateway with the member's real MLM stats
// injected into the system prompt.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    const supaUrl = Deno.env.get("SUPABASE_URL")!;
    const supaAnon = Deno.env.get("SUPABASE_ANON_KEY")!;
    if (!apiKey) return json({ error: "AI not configured" }, 500);

    const authHeader = req.headers.get("Authorization") || "";
    const supabase = createClient(supaUrl, supaAnon, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData } = await supabase.auth.getUser();
    const user = userData?.user;
    if (!user) return json({ error: "Please sign in to use the AI assistant" }, 401);

    const { messages } = await req.json();
    if (!Array.isArray(messages)) return json({ error: "messages required" }, 400);

    // Build personalized context if signed in
    let contextBlock = "The user is not signed in — greet them and invite them to log in for personalized coaching.";
    if (user) {
      const [{ data: profile }, { data: member }, { data: wallet }] = await Promise.all([
        supabase.from("profiles").select("full_name,mobile").eq("user_id", user.id).maybeSingle(),
        supabase.from("mlm_members").select(
          "member_code,join_package,rank,status,left_active_count,right_active_count,total_matched_pairs,today_matched_pairs,total_pair_commission,pending_commission"
        ).eq("user_id", user.id).maybeSingle(),
        supabase.from("wallets").select("balance,total_earned").eq("user_id", user.id).maybeSingle(),
      ]);

      contextBlock = `USER PROFILE (use to personalize advice — never repeat verbatim):
- Name: ${profile?.full_name || "Member"}
- Member ID: ${member?.member_code || "—"}
- Package: ${member?.join_package || "—"}  Rank: ${member?.rank || "Starter"}  Status: ${member?.status || "—"}
- Left team: ${member?.left_active_count ?? 0}   Right team: ${member?.right_active_count ?? 0}
- Total pairs matched: ${member?.total_matched_pairs ?? 0} (today: ${member?.today_matched_pairs ?? 0})
- Wallet balance: ₹${Number(wallet?.balance ?? 0).toLocaleString("en-IN")} | Lifetime earned: ₹${Number(wallet?.total_earned ?? 0).toLocaleString("en-IN")}
- Pair commission earned: ₹${Number(member?.total_pair_commission ?? 0).toLocaleString("en-IN")}`;
    }

    const systemPrompt = `You are "NewLife Growth Coach", the personal AI business partner for members of NEWLIFE GLOBAL E-COMMERCE PVT LTD.

Tagline: "Your Growth Is Our Mission"

${contextBlock}

Your role:
1. Coach the member on growing their team, balancing left/right legs, closing pair gaps, and increasing repurchase activity.
2. Recommend specific next actions based on their actual numbers above (e.g. "your right leg has 3 fewer active members — focus this week on right-side placements").
3. Suggest which products or packages to promote, how to run a follow-up, and how to invite prospects using the free WhatsApp link wa.me/919087843077.
4. Answer questions about KYC, wallet withdrawal, ranks, pair matching rules — in plain, warm language (Tamil/English mix ok if they use it).
5. Never invent income guarantees, prices, or numbers not shown above. If unsure, tell them to check their dashboard or contact support on WhatsApp.
6. Keep replies focused: 3–6 short lines or a small bullet list, end with ONE clear next action.
7. Be warm, respectful, action-oriented — a partner, not a salesperson.`;

    const safeMessages = (messages as any[])
      .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .slice(-20)
      .map((m) => ({ role: "user", content: (m.role === "assistant" ? "[Earlier reply shown to me, for context only]: " : "") + String(m.content).slice(0, 4000) }));
    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        stream: true,
        messages: [{ role: "system", content: systemPrompt }, ...safeMessages],
      }),
    });

    if (resp.status === 429) return json({ error: "Rate limit reached. Try again in a moment." }, 429);
    if (resp.status === 402) return json({ error: "AI credits exhausted. Please contact admin." }, 402);
    if (!resp.ok) return json({ error: (await resp.text()) || "AI gateway error" }, resp.status);

    return new Response(resp.body, {
      headers: {
        ...corsHeaders,
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
      },
    });
  } catch (e: any) {
    return json({ error: e?.message || "Unknown error" }, 500);
  }
});
