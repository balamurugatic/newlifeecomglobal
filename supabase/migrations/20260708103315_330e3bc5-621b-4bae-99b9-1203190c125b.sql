
CREATE OR REPLACE FUNCTION public.get_mlm_profiles_public()
RETURNS TABLE(user_id uuid, full_name text, mobile text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT p.user_id, p.full_name, p.mobile
  FROM public.profiles p
  WHERE EXISTS (SELECT 1 FROM public.mlm_members m WHERE m.user_id = p.user_id);
$$;

GRANT EXECUTE ON FUNCTION public.get_mlm_profiles_public() TO authenticated, anon;
