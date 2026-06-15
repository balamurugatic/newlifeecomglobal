
DROP VIEW IF EXISTS public.mlm_tree_public;

CREATE OR REPLACE FUNCTION public.get_mlm_tree_public()
RETURNS TABLE(
  id uuid,
  user_id uuid,
  member_code text,
  sponsor_id uuid,
  placement_parent_id uuid,
  "position" text,
  rank text,
  status text,
  join_package text,
  created_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT id, user_id, member_code, sponsor_id, placement_parent_id, position,
         COALESCE(rank, 'Starter') AS rank, status, join_package, created_at
  FROM public.mlm_members;
$$;

REVOKE EXECUTE ON FUNCTION public.get_mlm_tree_public() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_mlm_tree_public() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_mlm_tree_public() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_mlm_tree_public() TO service_role;
