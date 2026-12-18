import { readFileSync } from "node:fs";
import { transpileModule, ModuleKind } from "typescript";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

const userId = "11111111-1111-4111-8111-111111111111";

// Execute the actual edge handlers with in-memory service mocks; never use live accounts.
function harness(options: { internal?: boolean; isAdmin?: boolean; existing?: boolean; active?: boolean; twoFactor?: boolean } = {}) {
  const updateUserById = vi.fn();
  const setTemporaryPassword = vi.fn().mockResolvedValue("RequestedReset123!");
  const recordCredentials = vi.fn().mockResolvedValue({ emailStatus: "sent" });
  const recordWelcome = vi.fn().mockResolvedValue({ emailStatus: "sent", waLink: "https://wa.me/?text=welcome" });
  const insert = vi.fn().mockResolvedValue({ error: null });
  const invoke = vi.fn().mockResolvedValue({ data: { success: true }, error: null });
  const admin = {
    auth: { admin: {
      getUserById: vi.fn().mockResolvedValue({ data: { user: { email: "member@example.com", app_metadata: {} } } }),
      updateUserById,
    } },
    functions: { invoke },
    rpc: vi.fn().mockResolvedValue({ data: options.twoFactor !== false, error: null }),
    from: (table: string) => {
      const rows: Record<string, unknown> = {
        profiles: { full_name: "Test Member", mobile: "" },
        mlm_members: { member_code: "NLTEST", status: options.active === false ? "pending" : "active", sponsor_id: null },
        notification_events: options.existing ? { id: "existing-event" } : null,
      };
      const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: rows[table] }), insert };
      return query;
    },
  };
  const modules: Record<string, unknown> = {
    "https://esm.sh/@supabase/supabase-js@2.45.0": { createClient: () => admin },
    "npm:@supabase/supabase-js@2/cors": { corsHeaders: {} },
    "npm:zod@3.23.8": { z },
    "../_shared/caller.ts": { getCaller: async () => ({ userId, internal: options.internal ?? false, isAdmin: options.isAdmin ?? true }) },
    "../_shared/memberNotifications.ts": { recordMemberNotification: recordWelcome },
    "../_shared/credentialNotifications.ts": { credentialEventKey: (code: string) => `member-credentials:${code}`, recordMemberCredentialsNotification: recordCredentials },
    "../_shared/temporaryPassword.ts": { setTemporaryPassword, generateTemporaryPassword: () => "RequestedReset123!" },
  };
  function load(name: string) {
    let handler: (req: Request) => Promise<Response>;
    const source = readFileSync(`supabase/functions/${name}/index.ts`, "utf8");
    const js = transpileModule(source, { compilerOptions: { module: ModuleKind.CommonJS } }).outputText;
    new Function("require", "exports", "Deno", js)(
      (id: string) => { if (!(id in modules)) throw new Error(`Unexpected dependency: ${id}`); return modules[id]; },
      {}, { env: { get: () => "mock-only" }, serve: (fn: typeof handler) => { handler = fn; } },
    );
    return (body: Record<string, unknown>) => handler(new Request("https://test.invalid", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user_id: userId, ...body }),
    }));
  }
  return { load, updateUserById, setTemporaryPassword, recordCredentials, recordWelcome, insert, invoke };
}

describe("activation preserves chosen passwords", () => {
  it.each([{}, { issue_credentials: true }])("sends only a welcome for an activated member: %j", async (body) => {
    const h = harness();
    const response = await h.load("send-welcome-email")(body);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ success: true, credentials_status: "not_requested", credentials_wa_link: null });
    expect(h.recordWelcome).toHaveBeenCalledOnce();
    expect(h.setTemporaryPassword).not.toHaveBeenCalled();
    expect(h.updateUserById).not.toHaveBeenCalled();
    expect(h.recordCredentials).not.toHaveBeenCalled();
  });

  it("ignores legacy credential issuance even from an internal activation caller", async () => {
    const h = harness({ internal: true });
    await h.load("send-welcome-email")({ issue_credentials: true });
    expect(h.recordWelcome).toHaveBeenCalledOnce();
    expect(h.setTemporaryPassword).not.toHaveBeenCalled();
    expect(h.updateUserById).not.toHaveBeenCalled();
  });

  it("retries an existing welcome without resetting the password", async () => {
    const h = harness({ existing: true });
    await h.load("send-welcome-email")({ issue_credentials: true });
    expect(h.invoke).toHaveBeenCalledWith("member-notification", { body: { action: "retry", event_id: "existing-event" } });
    expect(h.setTemporaryPassword).not.toHaveBeenCalled();
    expect(h.updateUserById).not.toHaveBeenCalled();
  });

  it("does not notify or reset a pending member", async () => {
    const h = harness({ active: false });
    const response = await h.load("send-welcome-email")({ issue_credentials: true });
    expect(await response.json()).toMatchObject({ skipped: "member_not_active" });
    expect(h.recordWelcome).not.toHaveBeenCalled();
    expect(h.setTemporaryPassword).not.toHaveBeenCalled();
  });

  it("still allows an explicitly requested temporary reset through the protected action", async () => {
    const h = harness();
    const response = await h.load("admin-reset-password")({ generate_and_reveal: true });
    expect(response.status).toBe(200);
    expect(h.setTemporaryPassword).toHaveBeenCalledWith(expect.anything(), userId, "RequestedReset123!");
    expect(h.insert).toHaveBeenCalledWith(expect.objectContaining({ action: "admin_view_temporary_password" }));
  });

  it.each([{ isAdmin: false }, { twoFactor: false }])("refuses a temporary reset without authorized verified admin access: %j", async (options) => {
    const h = harness(options);
    const response = await h.load("admin-reset-password")({ generate_and_reveal: true });
    expect(response.status).toBe(403);
    expect(h.setTemporaryPassword).not.toHaveBeenCalled();
  });
});