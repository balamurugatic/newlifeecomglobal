CREATE OR REPLACE FUNCTION public.lookup_sponsor(p_token text)
 RETURNS TABLE(id uuid, user_id uuid, member_code text, status text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT m.id, m.user_id, m.member_code, m.status
  FROM public.mlm_members m
  WHERE m.status = 'active'
    AND (
      m.member_code = upper(trim(p_token))
      -- Compare as text: casting a Member ID to uuid raised an error for every non-uuid token.
      OR m.user_id::text = lower(trim(p_token))
    )
  LIMIT 1;
$function$;