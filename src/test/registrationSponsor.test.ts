import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, select, eq, maybeSingle } = vi.hoisted(() => ({
  rpc: vi.fn(), select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
import { lookupRegistrationSponsor } from "@/lib/registrationSponsor";

describe("registration sponsor resolution shared by member and service-center portals", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    select.mockReturnValue({ eq });
    eq.mockReturnValue({ maybeSingle });
    maybeSingle.mockResolvedValue({ data: { full_name: "Verified sponsor" }, error: null });
    rpc.mockImplementation((name: string) => {
      if (name === "lookup_sponsor") return Promise.resolve({ data: [{ id: "member-1", user_id: "user-1", member_code: "NL136046200626", status: "active" }], error: null });
      if (name === "get_mlm_profiles_public") return { select };
      return Promise.resolve({ data: { left_available: true, right_available: false }, error: null });
    });
  });

  it("returns the verified sponsor's canonical member ID and name", async () => {
    const sponsor = await lookupRegistrationSponsor(" nl136046200626 ");
    expect(rpc).toHaveBeenCalledWith("lookup_sponsor", { p_token: "NL136046200626" });
    expect(eq).toHaveBeenCalledWith("user_id", "user-1");
    expect(sponsor).toEqual({ id: "member-1", memberCode: "NL136046200626", name: "Verified sponsor", positions: { left: true, right: false } });
  });

  it("does not resolve a name or placement for an inactive sponsor", async () => {
    rpc.mockResolvedValueOnce({ data: [{ status: "inactive" }], error: null });
    expect(await lookupRegistrationSponsor("NL136046200626")).toBeNull();
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it("does not present a successful sponsor lookup when the name request fails", async () => {
    maybeSingle.mockResolvedValueOnce({ data: null, error: new Error("Lookup unavailable") });
    await expect(lookupRegistrationSponsor("NL136046200626")).rejects.toThrow("Lookup unavailable");
  });
});