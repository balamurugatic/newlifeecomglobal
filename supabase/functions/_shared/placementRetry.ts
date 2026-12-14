export const PLACEMENT_SLOT_CONSTRAINT = "mlm_members_placement_slot_unique";
export const MAX_PLACEMENT_ATTEMPTS = 3;

type PlacementError = {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
};

export type PlacementRpcResult<T> = {
  data: T | null;
  error: PlacementError | null;
};

/** Only the placement-slot unique violation is safe to retry. */
export function isPlacementSlotConflict(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as PlacementError;
  if (candidate.code !== "23505") return false;
  return [candidate.message, candidate.details, candidate.hint]
    .some((value) => String(value ?? "").includes(PLACEMENT_SLOT_CONSTRAINT));
}

/**
 * Re-runs an atomic placement RPC after another registration takes the slot.
 * The database has rolled back the failed call before the error is returned.
 */
export async function withPlacementRetry<T extends PlacementRpcResult<unknown>>(
  operation: () => PromiseLike<T>,
  maxAttempts = MAX_PLACEMENT_ATTEMPTS,
): Promise<T> {
  const attempts = Math.max(1, Math.floor(maxAttempts));
  let lastResult!: T;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    lastResult = await operation();
    if (!isPlacementSlotConflict(lastResult.error) || attempt === attempts) {
      return lastResult;
    }
  }

  return lastResult;
}
