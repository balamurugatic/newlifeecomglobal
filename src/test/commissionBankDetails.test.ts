import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { banksByMemberCode, maskAccountNumber } from "@/lib/commissionBankDetails";

describe("Commission History bank privacy and ownership", () => {
  it("masks accounts by default leaving only the last four digits", () => {
    expect(maskAccountNumber("123456789012")).toBe("••••••••9012");
  });
  it("does not reveal a short account or invent a missing account", () => {
    expect(maskAccountNumber("1234")).toBe("••••");
    expect(maskAccountNumber(null)).toBe("—");
  });
  it("uses the exact bank owner even when members have the same name or reordered bank rows", () => {
    const result = banksByMemberCode([
      { member_code: "NL001", user_id: "owner-a" },
      { member_code: "NL002", user_id: "owner-b" },
      { member_code: "NL003", user_id: "owner-c" },
    ], [
      { user_id: "owner-b", account_holder_name: "Same Name", account_number: "222222", ifsc_code: "BANK002" },
      { user_id: "owner-a", account_holder_name: "Same Name", account_number: "111111", ifsc_code: "BANK001" },
    ]);
    expect(result.NL001.account_number).toBe("111111");
    expect(result.NL002.ifsc_code).toBe("BANK002");
    expect(result.NL003).toBeUndefined();
    expect(result["owner"]).toBeUndefined();
  });
});