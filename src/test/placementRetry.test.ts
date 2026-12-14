import { describe, expect, it, vi } from "vitest";
import {
  MAX_PLACEMENT_ATTEMPTS,
  PLACEMENT_SLOT_CONSTRAINT,
  isPlacementSlotConflict,
  withPlacementRetry,
} from "@/lib/placementRetry";

const slotConflict = {
  code: "23505",
  message: `duplicate key value violates unique constraint "${PLACEMENT_SLOT_CONSTRAINT}"`,
  details: "",
};

describe("placement retry", () => {
  it("returns a successful placement without retrying", async () => {
    const success = { data: "member-1", error: null };
    const operation = vi.fn().mockResolvedValue(success);

    const result = await withPlacementRetry(operation);

    expect(result).toBe(success);
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it("retries a simultaneous slot conflict and returns the next available placement", async () => {
    const conflict = { data: null, error: slotConflict };
    const success = { data: "member-2", error: null };
    const operation = vi.fn()
      .mockResolvedValueOnce(conflict)
      .mockResolvedValueOnce(success);

    const result = await withPlacementRetry(operation);

    expect(result).toBe(success);
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it("stops after three attempts when the slot keeps conflicting", async () => {
    const conflict = { data: null, error: slotConflict };
    const operation = vi.fn().mockResolvedValue(conflict);

    const result = await withPlacementRetry(operation);

    expect(result).toBe(conflict);
    expect(operation).toHaveBeenCalledTimes(MAX_PLACEMENT_ATTEMPTS);
  });

  it("does not retry unrelated database or uniqueness errors", async () => {
    const otherUniqueError = {
      data: null,
      error: { code: "23505", message: 'duplicate key value violates unique constraint "mlm_members_user_id_key"' },
    };
    const operation = vi.fn().mockResolvedValue(otherUniqueError);

    const result = await withPlacementRetry(operation);

    expect(result).toBe(otherUniqueError);
    expect(operation).toHaveBeenCalledTimes(1);
    expect(isPlacementSlotConflict({ code: "42501", message: PLACEMENT_SLOT_CONSTRAINT })).toBe(false);
  });
});
