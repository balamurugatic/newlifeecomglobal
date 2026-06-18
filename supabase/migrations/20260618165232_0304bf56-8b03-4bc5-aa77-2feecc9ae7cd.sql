DROP POLICY IF EXISTS "Anyone view slabs" ON public.mlm_pair_matching_slabs;
CREATE POLICY "Authenticated view slabs" ON public.mlm_pair_matching_slabs
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Anyone view positions" ON public.mlm_positions;
CREATE POLICY "Authenticated view positions" ON public.mlm_positions
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "rms_view" ON public.repurchase_matching_slabs;
CREATE POLICY "rms_view_auth" ON public.repurchase_matching_slabs
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Anyone read repurchase settings" ON public.repurchase_settings;
CREATE POLICY "Authenticated read repurchase settings" ON public.repurchase_settings
  FOR SELECT TO authenticated USING (true);

REVOKE SELECT ON public.mlm_pair_matching_slabs FROM anon;
REVOKE SELECT ON public.mlm_positions FROM anon;
REVOKE SELECT ON public.repurchase_matching_slabs FROM anon;
REVOKE SELECT ON public.repurchase_settings FROM anon;