
-- affiliate_settings: remove public read
DROP POLICY IF EXISTS "Anyone read affiliate settings" ON public.affiliate_settings;

-- company_settings: remove broad authenticated read
DROP POLICY IF EXISTS "Authenticated can read settings" ON public.company_settings;

-- direct referral settings: admin only
DROP POLICY IF EXISTS "Authenticated read referral settings" ON public.direct_referral_settings;
DROP POLICY IF EXISTS "Authenticated read package overrides" ON public.direct_referral_package_overrides;

-- mlm commission settings: admin only
DROP POLICY IF EXISTS "Auth read commission settings" ON public.mlm_commission_settings;
DROP POLICY IF EXISTS "rcs_view" ON public.repurchase_commission_settings;

-- employees: admin only
DROP POLICY IF EXISTS "Staff+ can manage employees" ON public.employees;
CREATE POLICY "Admins manage employees" ON public.employees
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- payslips: admin only
DROP POLICY IF EXISTS "Staff+ can manage payslips" ON public.payslips;
CREATE POLICY "Admins manage payslips" ON public.payslips
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
