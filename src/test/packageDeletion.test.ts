import { beforeEach, describe, expect, it, vi } from "vitest";
import { packageConfirmationMatches, previewPackageDeletion, permanentlyDeletePackage } from "@/lib/packageDeletion";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
const id = "11111111-1111-4111-8111-111111111111";

beforeEach(() => rpc.mockReset());

describe("permanent package deletion", () => {
  it("requires the exact, non-empty package name", () => {
    expect(packageConfirmationMatches("BASIC", "BASIC")).toBe(true);
    for (const text of ["", "basic", " BASIC", "BASIC ", "OTHER"]) expect(packageConfirmationMatches(text, "BASIC")).toBe(false);
    expect(packageConfirmationMatches("", "")).toBe(false);
  });
  it("previews linked E-PINs without requesting a delete", async () => {
    const preview = { id, name: "BASIC", pv: 100, linked_epins: 111, items: 4, replacement_packages: 0 };
    rpc.mockResolvedValue({ data: preview, error: null });
    expect(await previewPackageDeletion(id)).toEqual(preview);
    expect(rpc).toHaveBeenCalledExactlyOnceWith("admin_delete_package", { p_package_id: id });
  });
  it("never requests deletion for a wrong name", async () => {
    await expect(permanentlyDeletePackage(id, "OTHER", "BASIC")).rejects.toThrow("exact package name");
    expect(rpc).not.toHaveBeenCalled();
  });
  it.each([0, 111])("allows confirmed deletion with %i linked pins through the atomic admin action", async (pins) => {
    rpc.mockResolvedValue({ data: { ok: true, detached_epins: pins }, error: null });
    expect(await permanentlyDeletePackage(id, "BASIC", "BASIC")).toEqual({ ok: true, detached_epins: pins });
    expect(rpc).toHaveBeenCalledExactlyOnceWith("admin_delete_package", { p_package_id: id, p_confirm_name: "BASIC" });
  });
  it("reports access denial without claiming deletion", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "Admin access required" } });
    await expect(permanentlyDeletePackage(id, "BASIC", "BASIC")).rejects.toThrow("Admin access required");
  });
  it("does not claim success without server confirmation", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await expect(permanentlyDeletePackage(id, "BASIC", "BASIC")).rejects.toThrow("not confirmed");
  });
});