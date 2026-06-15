
CREATE OR REPLACE FUNCTION public.lookup_sponsor(p_token text)
RETURNS TABLE(id uuid, user_id uuid, member_code text, status text)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT m.id, m.user_id, m.member_code, m.status
  FROM public.mlm_members m
  WHERE m.status = 'active'
    AND (
      m.member_code = upper(trim(p_token))
      OR (p_token ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          AND m.user_id = p_token::uuid)
    )
  LIMIT 1;
$$;

REVOKE EXECUTE ON FUNCTION public.lookup_sponsor(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_sponsor(text) TO anon;
GRANT EXECUTE ON FUNCTION public.lookup_sponsor(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.lookup_sponsor(text) TO service_role;
