REVOKE ALL ON FUNCTION public.is_live_user(uuid) FROM anon, authenticated, PUBLIC;
REVOKE ALL ON FUNCTION public.guard_commission_live_user() FROM anon, authenticated, PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_live_user(uuid) TO service_role;