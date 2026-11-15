import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabaseAdmin: mocks }));
import { useAdminOverview } from "@/hooks/useAdminOverview";

describe("admin overview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rpc.mockResolvedValue({ data: { summary: { paid_sales_amount: 25000, total_orders: 1500 }, rows: [] }, error: null });
    mocks.from.mockImplementation((table: string) => {
      const chain: Record<string, unknown> = {};
      chain.select = () => chain;
      chain.is = () => Promise.resolve({ count: 30, error: null });
      chain.eq = (col: string) => col === "is_service_center" ? chain : Promise.resolve({ count: table === "user_kyc" ? 4 : 2, error: null });
      chain.in = () => chain;
      chain.order = () => chain;
      chain.range = vi.fn().mockImplementation((offset: number) => Promise.resolve({ data: offset === 0 ? Array.from({ length: 1000 }, () => ({ status: "manual_review", amount: 10 })) : [{ status: "pending", amount: 50 }, { status: "failed", amount: 999 }], error: null }));
      return chain;
    });
  });
  it("uses server totals and counts all payout pages, excluding failed amounts from the review queue", async () => {
    const { result } = renderHook(() => useAdminOverview(true));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data?.users).toBe(30);
    expect(result.current.data?.business.paid_sales_amount).toBe(25000);
    expect(result.current.data?.payouts).toEqual({ count: 1001, amount: 10050, failed: 1 });
    expect(result.current.data?.withdrawals.pending_requests).toBe(2);
  });
  it("preserves successful totals and reports a refresh failure instead of showing false zeros", async () => {
    const { result } = renderHook(() => useAdminOverview(true));
    await waitFor(() => expect(result.current.loading).toBe(false));
    mocks.rpc.mockResolvedValue({ data: null, error: new Error("Report unavailable") });
    await act(async () => { await result.current.refresh(); });
    expect(result.current.error).toBe("Report unavailable");
    expect(result.current.data?.business.paid_sales_amount).toBe(25000);
  });
  it("does not request admin records before authorization", () => {
    renderHook(() => useAdminOverview(false));
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.from).not.toHaveBeenCalled();
  });
});