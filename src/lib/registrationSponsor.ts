import { supabase } from "@/integrations/supabase/client";

export async function lookupRegistrationSponsor(token: string) {
  const { data: rows, error } = await supabase.rpc("lookup_sponsor", {
    p_token: token.trim().toUpperCase(),
  });
  if (error) throw error;
  const member = Array.isArray(rows) ? rows[0] : rows;
  if (!member || member.status !== "active") return null;

  // Fetch only the verified sponsor's safe public name, not a private profile.
  const [profile, preview] = await Promise.all([
    supabase.rpc("get_mlm_profiles_public").select("full_name").eq("user_id", member.user_id).maybeSingle(),
    supabase.rpc("get_sponsor_tree_preview", { p_sponsor_member_id: member.id }),
  ]);
  if (profile.error) throw profile.error;
  if (preview.error) throw preview.error;
  const availability = preview.data as { left_available?: boolean; right_available?: boolean } | null;
  return {
    id: member.id,
    memberCode: member.member_code,
    name: profile.data?.full_name || "—",
    positions: { left: !!availability?.left_available, right: !!availability?.right_available },
  };
}