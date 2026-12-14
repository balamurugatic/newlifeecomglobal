CREATE UNIQUE INDEX IF NOT EXISTS mlm_members_placement_slot_unique
  ON public.mlm_members (placement_parent_id, position)
  WHERE placement_parent_id IS NOT NULL AND position IS NOT NULL;