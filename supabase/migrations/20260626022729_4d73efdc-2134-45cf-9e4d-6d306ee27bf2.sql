
-- 1. Pin search_path on remaining functions
ALTER FUNCTION public.norm_alnum(text) SET search_path = public;
ALTER FUNCTION public.norm_mobile(text) SET search_path = public;

-- 2. registration_audit_logs: drop permissive INSERT, restrict to service_role
DROP POLICY IF EXISTS "Service inserts audit logs" ON public.registration_audit_logs;
CREATE POLICY "Service role inserts audit logs"
  ON public.registration_audit_logs FOR INSERT TO service_role
  WITH CHECK (true);

-- 3. admin_2fa: restrict INSERT to admins only
DROP POLICY IF EXISTS "Users insert own 2FA" ON public.admin_2fa;
CREATE POLICY "Admins insert own 2FA"
  ON public.admin_2fa FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND has_role(auth.uid(), 'admin'::app_role));

-- Also restrict UPDATE/DELETE to admins
DROP POLICY IF EXISTS "Users update own 2FA" ON public.admin_2fa;
CREATE POLICY "Admins update own 2FA"
  ON public.admin_2fa FOR UPDATE TO authenticated
  USING (auth.uid() = user_id AND has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (auth.uid() = user_id AND has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admin views own 2FA status" ON public.admin_2fa;
CREATE POLICY "Admins view own 2FA status"
  ON public.admin_2fa FOR SELECT TO authenticated
  USING (auth.uid() = user_id AND has_role(auth.uid(), 'admin'::app_role));

-- Revoke direct column access to raw secret/backup_codes from authenticated;
-- edge functions use service_role and bypass these grants.
REVOKE SELECT (secret, backup_codes) ON public.admin_2fa FROM authenticated;

-- 4. products: hide internal margin columns from anonymous visitors
REVOKE SELECT (distributor_price, affiliate_percent, pv, repurchase_pv) ON public.products FROM anon;

-- 5. repurchase_settings: admin-only reads
DROP POLICY IF EXISTS "Authenticated read repurchase settings" ON public.repurchase_settings;
