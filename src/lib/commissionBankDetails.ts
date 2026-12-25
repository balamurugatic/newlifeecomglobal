import { supabase } from "@/integrations/supabase/client";

export type CommissionBank = {
  user_id: string;
  account_holder_name: string;
  account_number: string;
  ifsc_code: string;
};

export const maskAccountNumber = (account?: string | null) => {
  if (!account) return "—";
  // Short accounts must not be revealed in full by the last-four rule.
  return account.length <= 4 ? "•".repeat(account.length) : "•".repeat(account.length - 4) + account.slice(-4);
};

/** Exact Member ID -> account UUID -> bank owner. Never match by name or UUID prefix. */
export function banksByMemberCode(
  members: { member_code: string; user_id: string }[], banks: CommissionBank[],
) {
  const byOwner = new Map(banks.map(bank => [bank.user_id, bank]));
  return Object.fromEntries(members.flatMap(member => {
    const bank = byOwner.get(member.user_id);
    return bank ? [[member.member_code, bank]] : [];
  })) as Record<string, CommissionBank>;
}

/** Small batched, indexed reads; continue after short API responses, not just full pages. */
export async function loadCommissionBanks(codes: string[]): Promise<Record<string, CommissionBank>> {
  const members: { member_code: string; user_id: string }[] = [];
  const banks: CommissionBank[] = [];
  const uniqueCodes = [...new Set(codes)];
  for (let i = 0; i < uniqueCodes.length; i += 100) {
    let offset = 0;
    for (;;) {
      const { data, error } = await supabase.from("mlm_members")
        .select("member_code, user_id").in("member_code", uniqueCodes.slice(i, i + 100))
        .order("member_code").range(offset, offset + 99);
      if (error) throw error;
      if (!data?.length) break;
      members.push(...data);
      offset += data.length;
      if (offset === 100) break;
    }
  }
  const ids = [...new Set(members.map(member => member.user_id))];
  for (let i = 0; i < ids.length; i += 100) {
    let offset = 0;
    for (;;) {
      const { data, error } = await supabase.from("user_bank_details")
        .select("user_id, account_holder_name, account_number, ifsc_code")
        .in("user_id", ids.slice(i, i + 100)).order("user_id").range(offset, offset + 99);
      if (error) throw error;
      if (!data?.length) break;
      banks.push(...data);
      offset += data.length;
      if (offset === 100) break;
    }
  }
  return banksByMemberCode(members, banks);
}