import { describe, it, expect } from "vitest";
import { findTransferMember, normalizeMemberCode } from "@/lib/epinTransferMember";

function fakeClient(members: any[], profiles: any[]) {
  const calls: string[] = [];
  return {
    calls,
    from(table: string) {
      const q: any = {
        select(cols: string) { calls.push(`${table}:${cols}`); return q; },
        ilike(_c: string, v: string) { q.rows = members.filter((m) => m.member_code.toLowerCase() === v.toLowerCase()); return q; },
        eq(_c: string, v: string) { q.rows = profiles.filter((p) => p.user_id === v); return q; },
        async maybeSingle() { return { data: q.rows[0] ?? null, error: null }; },
      };
      return q;
    },
  };
}

const members = [{ user_id: "u1", member_code: "NL258513161126" }];
const profiles = [{ user_id: "u1", full_name: "BALAMURALI B" }];

describe("E-PIN transfer member lookup", () => {
  it("finds a registered member by Member ID", async () => {
    const c = fakeClient(members, profiles);
    expect(await findTransferMember(c, "NL258513161126")).toEqual({ user_id: "u1", name: "BALAMURALI B", code: "NL258513161126" });
    expect(c.calls.some((s) => s.includes("profiles!") || s.includes("profiles("))).toBe(false);
  });
  it("accepts lower case and stray spaces", async () => {
    expect((await findTransferMember(fakeClient(members, profiles), " nl258513 161126 "))?.user_id).toBe("u1");
    expect(normalizeMemberCode(" nl1 ")).toBe("NL1");
  });
  it("still finds a member whose profile name is missing", async () => {
    expect((await findTransferMember(fakeClient(members, []), "NL258513161126"))?.name).toBe("Member");
  });
  it("returns null for an unknown Member ID", async () => {
    expect(await findTransferMember(fakeClient(members, profiles), "NL000")).toBeNull();
  });
});
