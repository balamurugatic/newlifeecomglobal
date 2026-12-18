// Member lookup for admin E-PIN transfers. mlm_members and profiles are linked
// only by user_id (no foreign key), so the name is read in a second query
// instead of an embedded join, which the Data API rejects.
export type TransferMember = { user_id: string; name: string; code: string };

export function normalizeMemberCode(input: string): string {
  return (input || "").replace(/\s+/g, "").toUpperCase();
}

export async function findTransferMember(client: any, input: string): Promise<TransferMember | null> {
  const code = normalizeMemberCode(input);
  if (!code) return null;
  const { data: member, error } = await client.from("mlm_members")
    .select("user_id, member_code")
    .ilike("member_code", code.replace(/([\\%_])/g, "\\$1"))
    .maybeSingle();
  if (error) throw error;
  if (!member?.user_id) return null;
  const { data: profile } = await client.from("profiles")
    .select("full_name").eq("user_id", member.user_id).maybeSingle();
  return { user_id: member.user_id, name: profile?.full_name || "Member", code: member.member_code };
}
