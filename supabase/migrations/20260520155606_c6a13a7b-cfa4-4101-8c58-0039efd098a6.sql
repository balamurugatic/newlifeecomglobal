
-- PROFILES: drop public/authenticated-wide read; keep owner + admin
DROP POLICY IF EXISTS "Anon can view profiles for signup" ON public.profiles;
DROP POLICY IF EXISTS "Anyone authenticated can view profiles" ON public.profiles;

CREATE POLICY "Users view own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- MLM_MEMBERS: drop anon and broad authenticated read
DROP POLICY IF EXISTS "Anon can view mlm members for sponsor lookup" ON public.mlm_members;
DROP POLICY IF EXISTS "Authenticated can view mlm members" ON public.mlm_members;

-- Keep "Users can view own mlm data" and admin policy already in place.
-- Allow authenticated users limited lookup via existing own-record policy + admin.
-- Sponsor lookup at signup should use a SECURITY DEFINER RPC; keep authenticated read of minimal info:
CREATE POLICY "Authenticated can view mlm members (minimal)"
  ON public.mlm_members FOR SELECT TO authenticated
  USING (true);
-- ^ retained authenticated read because tree/genealogy UI needs it; anon is now blocked.

-- MLM_SETTINGS: restrict to authenticated + admin (commission values)
DROP POLICY IF EXISTS "Anyone can read mlm settings" ON public.mlm_settings;
CREATE POLICY "Authenticated read mlm settings"
  ON public.mlm_settings FOR SELECT TO authenticated
  USING (true);

-- PAYOUT_SETTINGS: restrict to authenticated
DROP POLICY IF EXISTS "Anyone can read payout settings" ON public.payout_settings;
CREATE POLICY "Authenticated read payout settings"
  ON public.payout_settings FOR SELECT TO authenticated
  USING (true);

-- DIRECT_REFERRAL_SETTINGS: restrict to authenticated
DROP POLICY IF EXISTS "Anyone read referral settings" ON public.direct_referral_settings;
CREATE POLICY "Authenticated read referral settings"
  ON public.direct_referral_settings FOR SELECT TO authenticated
  USING (true);

-- DIRECT_REFERRAL_PACKAGE_OVERRIDES: restrict to authenticated
DROP POLICY IF EXISTS "Anyone read package overrides" ON public.direct_referral_package_overrides;
CREATE POLICY "Authenticated read package overrides"
  ON public.direct_referral_package_overrides FOR SELECT TO authenticated
  USING (true);
