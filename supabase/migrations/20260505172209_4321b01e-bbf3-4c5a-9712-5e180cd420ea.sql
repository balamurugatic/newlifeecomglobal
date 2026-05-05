ALTER TABLE public.mlm_members
  ADD COLUMN IF NOT EXISTS rank_note_visible boolean NOT NULL DEFAULT false;