-- Remove user UPDATE access on sensitive MLM/wallet tables.
-- All legitimate writes go through SECURITY DEFINER functions (auto_place_member,
-- process_binary_matching, transfer_direct_to_main, admin_adjust_*, etc.) or
-- through admin RLS policies. No client code calls .update() on these tables as a user.

DROP POLICY IF EXISTS "Users can update own mlm record" ON public.mlm_members;

-- Wallets: drop any user-facing UPDATE policy if present (admins keep ALL access
-- via existing admin policy; SECURITY DEFINER functions bypass RLS).
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT polname FROM pg_policy
    WHERE polrelid = 'public.wallets'::regclass
      AND polcmd = 'w'  -- UPDATE
      AND polname NOT ILIKE '%admin%'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.wallets', r.polname);
  END LOOP;
END $$;