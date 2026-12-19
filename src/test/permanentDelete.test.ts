import { readFileSync } from "node:fs";
import { transpileModule, ModuleKind } from "typescript";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { confirmationMatches, confirmationText } from "@/lib/permanentDelete";

const adminId = "11111111-1111-4111-8111-111111111111";
const targetId = "22222222-2222-4222-8222-222222222222";

// Runs the real edge handler with in-memory services; no live account is touched.
function harness(o: { isAdmin?: boolean; twoFactor?: boolean; blockers?: string[]; found?: boolean; self?: boolean; group?: boolean } = {}) {
  const members = [{ user_id: o.self ? adminId : targetId, member_code: "NLTEST1" }, ...(o.group ? [{ user_id: "33333333-3333-4333-8333-333333333333", member_code: "NLCHILD" }] : [])];
  const purge = vi.fn().mockResolvedValue({ data: { ok: true, members, removed: { profiles: members.length } }, error: null });
  const deleteUser = vi.fn().mockResolvedValue({ error: null });
  const target = o.self ? adminId : targetId;
  const admin = {
    auth: { admin: { deleteUser, updateUserById: vi.fn(), getUserById: vi.fn().mockResolvedValue({ data: { user: { email: "m@example.com" } } }) } },
    storage: { from: () => ({ list: async () => ({ data: [] }), remove: vi.fn() }) },
    rpc: (name: string, args: unknown) => {
      if (name === "admin_2fa_satisfied") return Promise.resolve({ data: o.twoFactor !== false, error: null });
      if (name === "member_delete_group_check") return Promise.resolve({ data: o.found === false ? { found: false } : {
        found: true, user_id: target, member_code: "NLTEST1", full_name: "Wrong Entry", blockers: o.blockers ?? [], related: {}, members, group_token: "a".repeat(32),
      }, error: null });
      if (name === "purge_member_group") return purge(args);
      throw new Error(`Unexpected rpc ${name}`);
    },
    from: (table: string) => {
      const q: any = { select: () => q, eq: () => q, insert: vi.fn().mockResolvedValue({ error: null }),
        limit: async () => ({ data: table === "mlm_members" && o.found !== false ? [{ user_id: target }] : [], error: null }),
        then: (r: (v: unknown) => void) => r({ data: [], error: null }) };
      return q;
    },
  };
  const modules: Record<string, unknown> = {
    "https://esm.sh/@supabase/supabase-js@2.45.0": { createClient: () => admin },
    "npm:@supabase/supabase-js@2/cors": { corsHeaders: {} },
    "npm:zod@3.23.8": { z },
    "../_shared/caller.ts": { getCaller: async () => ({ userId: adminId, internal: false, isAdmin: o.isAdmin ?? true }) },
  };
  let handler: (req: Request) => Promise<Response>;
  const js = transpileModule(readFileSync("supabase/functions/admin-delete-user/index.ts", "utf8"),
    { compilerOptions: { module: ModuleKind.CommonJS } }).outputText;
  new Function("require", "exports", "Deno", js)(
    (id: string) => { if (!(id in modules)) throw new Error(`Unexpected dependency: ${id}`); return modules[id]; },
    {}, { env: { get: () => "mock-only" }, serve: (fn: typeof handler) => { handler = fn; } },
  );
  const call = (body: Record<string, unknown>) => handler(new Request("https://test.invalid", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));
  return { call, purge, deleteUser };
}

describe("permanent member delete", () => {
  it("requires the exact Member ID to be typed", () => {
    expect(confirmationText("NLTEST1")).toBe("NLTEST1");
    expect(confirmationMatches(" nltest1 ", "NLTEST1")).toBe(true);
    expect(confirmationMatches("NLTEST", "NLTEST1")).toBe(false);
    expect(confirmationMatches("", "NLTEST1")).toBe(false);
    expect(confirmationMatches("", null)).toBe(false);
  });

  it("refuses non-admins and admins without two-factor verification", async () => {
    for (const o of [{ isAdmin: false }, { twoFactor: false }]) {
      const h = harness(o);
      const res = await h.call({ action: "delete", member_code: "NLTEST1", confirm_member_code: "NLTEST1" });
      expect(res.status).toBe(403);
      expect(h.purge).not.toHaveBeenCalled();
      expect(h.deleteUser).not.toHaveBeenCalled();
    }
  });

  it("deletes nothing when the typed Member ID is wrong or missing", async () => {
    for (const confirm of ["NLTEST2", "", undefined]) {
      const h = harness();
      const res = await h.call({ action: "delete", member_code: "NLTEST1", confirm_member_code: confirm });
      expect(res.status).toBe(400);
      expect(h.purge).not.toHaveBeenCalled();
      expect(h.deleteUser).not.toHaveBeenCalled();
    }
  });

  it("deletes nothing when other members depend on the ID, or it is the admin's own", async () => {
    for (const o of [{ blockers: ["2 member(s) are sponsored by this ID"] }, { self: true }]) {
      const h = harness(o);
      const res = await h.call({ action: "delete", member_code: "NLTEST1", confirm_member_code: "NLTEST1" });
      expect(res.status).toBe(409);
      expect(h.purge).not.toHaveBeenCalled();
      expect(h.deleteUser).not.toHaveBeenCalled();
    }
  });

  it("preview never deletes, and reports an unknown Member ID as not found", async () => {
    const h = harness();
    const body = await (await h.call({ action: "preview", member_code: "NLTEST1" })).json();
    expect(body).toMatchObject({ found: true, member_code: "NLTEST1", confirm_text: "NLTEST1" });
    expect(await (await harness({ found: false }).call({ action: "preview", member_code: "NLNONE" })).json()).toEqual({ found: false });
    expect(h.purge).not.toHaveBeenCalled();
    expect(h.deleteUser).not.toHaveBeenCalled();
  });

  it("removes the records and the sign-in account once confirmed, and logs the admin", async () => {
    const h = harness();
    const res = await h.call({ action: "delete", member_code: "NLTEST1", confirm_member_code: "nltest1", group_token: "a".repeat(32), reason: "Wrong sponsor" });
    expect(res.status).toBe(200);
    expect(h.purge).toHaveBeenCalledWith({ p_user_id: targetId, p_admin_id: adminId, p_confirm: "nltest1", p_group_token: "a".repeat(32), p_reason: "Wrong sponsor" });
    expect(h.deleteUser).toHaveBeenCalledWith(targetId);
  });
  it("refuses a missing or changed affected-group confirmation", async () => {
    for (const token of [undefined, "b".repeat(32)]) {
      const h = harness({ group: true });
      const res = await h.call({ action: "delete", member_code: "NLTEST1", confirm_member_code: "NLTEST1", group_token: token });
      expect(res.status).toBe(409);
      expect(h.purge).not.toHaveBeenCalled();
      expect(h.deleteUser).not.toHaveBeenCalled();
    }
  });
  it("shows every affected member and removes each confirmed sign-in account", async () => {
    const h = harness({ group: true });
    const preview = await (await h.call({ action: "preview", member_code: "NLTEST1" })).json();
    expect(preview.members.map((m: any) => m.member_code)).toEqual(["NLTEST1", "NLCHILD"]);
    const res = await h.call({ action: "delete", member_code: "NLTEST1", confirm_member_code: "NLTEST1", group_token: preview.group_token });
    expect(res.status).toBe(200);
    expect(h.deleteUser.mock.calls.map(c => c[0])).toEqual([targetId, "33333333-3333-4333-8333-333333333333"]);
  });
});
