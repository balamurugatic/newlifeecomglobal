// Browser-safe re-export of the same retry rule used by registration functions.
export {
  MAX_PLACEMENT_ATTEMPTS,
  PLACEMENT_SLOT_CONSTRAINT,
  isPlacementSlotConflict,
  withPlacementRetry,
} from "../../supabase/functions/_shared/placementRetry";
export type { PlacementRpcResult } from "../../supabase/functions/_shared/placementRetry";
